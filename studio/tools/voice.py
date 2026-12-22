"""
Voice + word timing for the studio.

Reads ../script.json, makes narration for each segment, and writes:
  ../public/voice.wav          the full narration
  ../src/timeline.json         every word with start/end seconds, grouped by segment

Voice providers (first one available wins):
  1. Your own recording:   python voice.py --recording path/to/voice.wav   (needs faster-whisper)
  2. ElevenLabs:           set ELEVENLABS_API_KEY and script.json voice.elevenlabs_voice_id
  3. Edge TTS (free, placeholder quality)

Script syntax inside "say":
  *word*            highlighted in captions (can span several words: *حماية من التتبع*)
  [VLC|في إل سي]    show "VLC" on screen, speak "في إل سي"
"""
import argparse
import asyncio
import base64
import json
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUILD = os.path.join(ROOT, "build")
PUBLIC = os.path.join(ROOT, "public")
TIMELINE = os.path.join(ROOT, "src", "timeline.json")
FF = shutil.which("ffmpeg") or "ffmpeg"
GAP = 0.35  # silence between segments, seconds
LEAD = 0.4  # silence before the first word

DIACRITICS = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]")
PUNCT = re.compile(r"[^\w\u0600-\u06FF]+")


def norm(s):
    s = DIACRITICS.sub("", s)
    s = PUNCT.sub("", s)
    return s.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ة", "ه").replace("ى", "ي").lower()


def tokenize(say):
    """-> list of {display, spoken, hl}"""
    pairs = []

    def keep(m):
        pairs.append((m.group(1), m.group(2)))
        return f"\u0001{len(pairs) - 1}\u0001"

    s = re.sub(r"\[([^|\]]+)\|([^\]]+)\]", keep, say)
    tokens, hl = [], False
    for raw in s.split():
        start_hl = raw.startswith("*")
        if start_hl:
            hl = True
            raw = raw[1:]
        end_hl = "*" in raw
        raw = raw.replace("*", "")
        m = re.search("\u0001(\\d+)\u0001", raw)
        if m:
            disp, spoken = pairs[int(m.group(1))]
            display = raw.replace(m.group(0), disp)
            spoken_txt = raw.replace(m.group(0), spoken)
        else:
            display = spoken_txt = raw
        tokens.append({"display": display, "spoken": spoken_txt, "hl": hl})
        if end_hl:
            hl = False
    return tokens


def run(cmd):
    subprocess.run(cmd, check=True)


def probe(path):
    r = subprocess.run([FF, "-i", path], capture_output=True, text=True)
    m = re.search(r"Duration: (\d+):(\d+):(\d+(?:\.\d+)?)", r.stderr)
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


def align(tokens, marks):
    """marks: list of (text, start, end) in seconds for spoken words, in order.
    Gives each display token a start/end."""
    out, j = [], 0
    for tok in tokens:
        subs = [w for w in tok["spoken"].split() if norm(w)]
        if not subs:
            continue
        first = last = None
        for w in subs:
            k = j
            while k < len(marks) and k < j + 4 and norm(marks[k][0]) != norm(w):
                k += 1
            if k < len(marks) and k < j + 4:
                j = k
            if j >= len(marks):
                break
            first = first or marks[j]
            last = marks[j]
            j += 1
        if first is None:
            prev_end = out[-1]["end"] if out else 0.0
            first = last = ("", prev_end, prev_end + 0.3)
        out.append({"text": tok["display"], "hl": tok["hl"], "start": round(first[1], 3), "end": round(last[2], 3)})
    return out


# ---------------- providers ----------------
async def edge_segment(text, voice, mp3):
    import edge_tts

    comm = edge_tts.Communicate(text, voice, rate="+0%", boundary="WordBoundary")
    marks = []
    with open(mp3, "wb") as f:
        async for ch in comm.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                s = ch["offset"] / 1e7
                marks.append((ch["text"], s, s + ch["duration"] / 1e7))
    return marks


DEFAULT_SETTINGS = {"stability": 1.0, "similarity_boost": 0.85, "style": 0.0, "use_speaker_boost": True, "speed": 1.0}


def eleven_segment(text, voice_id, model, mp3, prev_text, next_text, settings=None):
    import urllib.request

    payload = {
        "text": text,
        "model_id": model,
        "voice_settings": settings or DEFAULT_SETTINGS,
    }
    if model != "eleven_v3":  # request stitching is not offered for eleven_v3
        payload["previous_text"] = prev_text or None
        payload["next_text"] = next_text or None
    body = json.dumps(payload).encode()
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps?output_format=mp3_44100_128",
        data=body, headers={"xi-api-key": os.environ["ELEVENLABS_API_KEY"], "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=300) as r:
        data = json.loads(r.read())
    with open(mp3, "wb") as f:
        f.write(base64.b64decode(data["audio_base64"]))
    al = data["alignment"]
    marks, cur, cs, ce = [], "", None, None
    for ch, s, e in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
        if ch.isspace():
            if cur:
                marks.append((cur, cs, ce))
            cur, cs = "", None
            continue
        cur += ch
        cs = s if cs is None else cs
        ce = e
    if cur:
        marks.append((cur, cs, ce))
    return marks


def whisper_marks(path):
    from faster_whisper import WhisperModel

    model = WhisperModel("small", device="cpu", compute_type="int8")
    segs, _ = model.transcribe(path, language="ar", word_timestamps=True)
    return [(w.word.strip(), w.start, w.end) for s in segs for w in s.words]


# ---------------- main ----------------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--recording", help="use your own recorded narration (one file for the whole script)")
    args = ap.parse_args()

    os.makedirs(BUILD, exist_ok=True)
    os.makedirs(PUBLIC, exist_ok=True)
    os.makedirs(os.path.dirname(TIMELINE), exist_ok=True)
    script = json.load(open(os.path.join(ROOT, "script.json"), encoding="utf-8"))
    segs = script["segments"]
    toks = [tokenize(s["say"]) for s in segs]
    spoken = [" ".join(t["spoken"] for t in tk) for tk in toks]
    voice_out = os.path.join(PUBLIC, "voice.wav")
    timeline = []

    if args.recording:
        provider = "recording"
        run([FF, "-y", "-loglevel", "error", "-i", args.recording, "-ac", "1", "-ar", "44100", voice_out])
        marks = whisper_marks(voice_out)
        words = align([t for tk in toks for t in tk], marks)
        i = 0
        for s, tk in zip(segs, toks):
            n = len([t for t in tk if norm(t["spoken"])])
            w = words[i:i + n]
            i += n
            timeline.append({**s, "words": w, "start": max(0, w[0]["start"] - 0.2), "end": w[-1]["end"] + 0.25})
        total = probe(voice_out)
    else:
        key = os.environ.get("ELEVENLABS_API_KEY")
        vid = script["voice"].get("elevenlabs_voice_id")
        provider = "elevenlabs" if key and vid else "edge"
        if provider == "elevenlabs" and script["voice"].get("whole_script", True):
            # One request for the whole script, so pace and accent stay the same throughout.
            settings = {**DEFAULT_SETTINGS, **script["voice"].get("elevenlabs_settings", {})}
            model = script["voice"]["elevenlabs_model"]
            if model == "eleven_v3":
                settings.pop("speed", None)
            # A long script can go in a few requests, each a run of whole segments:
            # voice.chunk_sizes lists how many segments each request takes.
            sizes = script["voice"].get("chunk_sizes") or [len(spoken)]
            if sum(sizes) != len(spoken):
                sys.exit("voice.chunk_sizes must add up to the number of segments")
            marks, wavs, t0, i0 = [], [], 0.0, 0
            for ci, n in enumerate(sizes):
                mp3 = os.path.join(BUILD, f"whole{ci}.mp3")
                part = eleven_segment("\n\n".join(spoken[i0:i0 + n]), vid, model, mp3, "", "", settings)
                i0 += n
                lead = LEAD if ci == 0 else 0.0
                filters = ([f"adelay={int(lead * 1000)}:all=1"] if lead else []) + \
                          ([f"apad=pad_dur={GAP}"] if ci < len(sizes) - 1 else [])
                wav = os.path.join(BUILD, f"whole{ci}.wav")
                run([FF, "-y", "-loglevel", "error", "-i", mp3] + (["-af", ",".join(filters)] if filters else [])
                    + ["-ac", "1", "-ar", "44100", wav])
                marks += [(m[0], m[1] + t0 + lead, m[2] + t0 + lead) for m in part]
                wavs.append(wav)
                t0 += probe(wav)
            if len(wavs) == 1:
                shutil.copyfile(wavs[0], voice_out)
            else:
                cmd = [FF, "-y", "-loglevel", "error"]
                for wv in wavs:
                    cmd += ["-i", wv]
                run(cmd + ["-filter_complex", f"concat=n={len(wavs)}:v=0:a=1", voice_out])
            words = align([t for tk in toks for t in tk], marks)
            i = 0
            for k, (s, tk) in enumerate(zip(segs, toks)):
                n = len([t for t in tk if norm(t["spoken"])])
                w = words[i:i + n]
                i += n
                timeline.append({**s, "words": w, "start": 0.0 if k == 0 else w[0]["start"] - 0.15, "end": w[-1]["end"] + 0.25})
            total = probe(voice_out)
            for a, b in zip(timeline, timeline[1:]):
                a["end"] = b["start"]
            timeline[-1]["end"] = round(total + 0.8, 3)
            out = {"channel": script["channel"], "provider": provider, "model": model, "settings": settings,
                   "duration": timeline[-1]["end"], "segments": timeline}
            json.dump(out, open(TIMELINE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
            print(f"provider={provider} whole-script duration={out['duration']:.2f}s")
            return
        wavs, t0 = [], 0.0
        for i, (s, tk, text) in enumerate(zip(segs, toks, spoken)):
            mp3 = os.path.join(BUILD, f"seg{i}.mp3")
            if provider == "elevenlabs":
                marks = eleven_segment(text, vid, script["voice"]["elevenlabs_model"], mp3,
                                       spoken[i - 1] if i else "", spoken[i + 1] if i + 1 < len(spoken) else "")
            else:
                marks = asyncio.run(edge_segment(text, script["voice"]["edge_voice"], mp3))
            lead = LEAD if i == 0 else 0.0
            dur = probe(mp3) + lead + GAP
            wav = os.path.join(BUILD, f"seg{i}.wav")
            delay = int(lead * 1000)
            run([FF, "-y", "-loglevel", "error", "-i", mp3, "-af", f"adelay={delay}:all=1,apad",
                 "-t", f"{dur:.3f}", "-ac", "1", "-ar", "44100", wav])
            wavs.append(wav)
            w = align(tk, [(m[0], m[1] + t0 + lead, m[2] + t0 + lead) for m in marks])
            timeline.append({**s, "words": w, "start": round(t0, 3), "end": round(t0 + dur, 3)})
            t0 += dur
        cmd = [FF, "-y", "-loglevel", "error"]
        for wv in wavs:
            cmd += ["-i", wv]
        cmd += ["-filter_complex", f"concat=n={len(wavs)}:v=0:a=1", voice_out]
        run(cmd)
        total = t0

    # segments hand over exactly at the next segment's start
    for a, b in zip(timeline, timeline[1:]):
        a["end"] = b["start"]
    timeline[-1]["end"] = round(total + 0.8, 3)
    out = {"channel": script["channel"], "provider": provider, "duration": timeline[-1]["end"], "segments": timeline}
    json.dump(out, open(TIMELINE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"provider={provider} duration={out['duration']:.2f}s words={sum(len(s['words']) for s in timeline)}")


if __name__ == "__main__":
    sys.exit(main())
