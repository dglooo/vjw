## TL;DR
For mixed files, benchmark ADTOF on individual drum hits and EDMFormer on sections.
For line-in, estimate pulse continuously and detect attacks from recent audio. Confirm a drop over time.
I found no verified browser package combining low-latency, instrument-specific detection on mixed DnB with drop recognition.

## Freshness
2026-12-18, 06fef3e. Primary-source review only. No models installed, audio uploaded or new benchmarks run.
Scope follows `thoughts/spec_veejay_wizard.md` §§2, 5–6. The pilot uses local files and stereo line-in in Chrome.

## §1 Local files
- [ADTOF](https://github.com/MZehren/ADTOF) estimates kick, snare, toms, hi-hat and grouped crash/ride from a full mix. Its [paper](https://www.mdpi.com/2624-6120/4/4/42) reports a rock/metal bias in ADTOF-YT. DnB hit accuracy remains unknown.
- The [PyTorch port](https://github.com/xavriley/ADTOF-pytorch#usage) uses torch, librosa, NumPy and pretty_midi. After installation, `adtof --audio song.wav --out drums.mid --device cpu` produces fixed-velocity notes. Verify the packaged .pth first. The [CLI](https://github.com/xavriley/ADTOF-pytorch/blob/main/src/adtof_pytorch/cli.py#L65-L74) silently skips missing weights.
- Its [bidirectional model](https://github.com/xavriley/ADTOF-pytorch/blob/main/src/adtof_pytorch/model.py#L165-L171) uses future frames. The [ONNX conversion](https://huggingface.co/thebluescreen/adtof-drums-onnx) scores every 10 ms at 44.1 kHz mono. Browser compatibility needs testing. Original repository and ONNX weights use CC BY-NC-SA 4.0. I found no explicit port code license.
- Alternative [DrumScript](https://pypi.org/project/drumscript/#cli-usage) (Python, Apache-2.0, alpha) accepts `drumscript song.wav --full-song` and writes JSON and MIDI. [Demucs](https://github.com/facebookresearch/demucs) isolates the drum stem before rule-based classification. Demucs code is MIT. Separate weight terms were unverified.

## §2 Sections
- [EDM-98](https://github.com/25ohms/EDM-98#gradio-demo) offers local Python inference on CPU or Apple Metal and a waveform with buildup, drop and breakdown labels. It needs EDMFormer checkpoints plus MuQ and MusicFM. Installing the dataset alone omits inference setup.
- The [study](https://arxiv.org/pdf/2603.08759) reports 0.616 boundary hit rate within ±0.5 s across sections on ten test songs. Only 14.3% of all 98 tracks were DnB/Jungle. Treat boundaries as candidates and refine against nearby attacks.
- [EDM-98](https://github.com/25ohms/EDM-98#licensing) declares CC BY 4.0 for its code and model materials, MIT for metadata. [MusicFM weights](https://huggingface.co/minzwon/MusicFM) are MIT. [MuQ](https://github.com/tencent-ailab/MuQ#license) has MIT code and CC BY-NC 4.0 weights.

## §3 Live audio
- [BeatNet](https://github.com/mjhydri/BeatNet#usage-example-1-streaming-mode) tracks beats and downbeats with a causal particle filter. The Python package includes weights, uses PyAudio for streaming and has a [CC BY 4.0 repository license](https://github.com/mjhydri/BeatNet/blob/main/LICENSE). These outputs give no drum identity.
- [EssentiaTD](https://github.com/DarienBrito/EssentiaTD#rhythm-drum-triggers) uses recent spectral changes to trigger kick, percussion and hat (C++, TouchDesigner, AGPL-3.0, no weights). Its author reports 26.7/23.1/19.3 ms median trigger delay at 60 fps. Percussion includes claps and toms and scored 0.443 F1 against snares in full mixes.
- [Weber et al.](https://www.audiolabs-erlangen.de/content/05_fau/professor/00_mueller/03_publications/2024_WeberUML_DrumFewShot_IoS.pdf) report 42.8 ms mean trigger delay for Proto-BL8-RT on MDB mixtures. Their eight-class comparison gave F1 0.65 on MDB and 0.42 on electronic-heavy RBMA. I could not verify a reusable checkpoint. Neither latency study measures our complete line-in to screen path.
- [Minim](https://github.com/ddf/Minim/blob/main/src/main/java/ddf/minim/analysis/BeatDetect.java) has three causal band heuristics for kick, snare and hi-hat (Java, LGPL-2.0-or-later, no weights). The [browser port](https://github.com/trippedout/beatdetect/blob/master/beatdetect.js#L342-L374) keeps the hat helper private.

## §4 Comparison
Hand-label DnB hits and drops separately. The existing 19-song replay found 26/49 main drops within ±0.5 s with either automatic or reference tempo. See `agents/audio-dsp/audio_visual_detectors_2026-12-18.md` §§2, 13–14. The lead subsequently measured ADTOF on all 23 public full mixes in `agents/research/_adhoc/dj_audio_2026-12-18.md` §2.
