## TL;DR

- Press the physical `C` key on the live stage, or click **Camera** in the top toolbar.
- In the input menu, select a camera, set **Camera picture shown**, and choose **corner** for a full picture in the lower right.
- After choosing a scene in the `L` editor, press `L` again to return to the live stage.

## Freshness

2026-12-18, source at `295d5dd`. Spec context in `thoughts/spec_veejay_wizard.md` §2.6 and §4. `research_camera_overlay_2026-12-16.md` §5 predates the `C` binding.

## §1 Controls and visibility

- `C` and the toolbar button toggle the same saved switch, off by default. Choosing a look only saves that look. The toolbar can display an enabled switch while the picture is unavailable. `web/src/app.ts:347–349`, `web/src/ui/Overlay.tsx:290–297,370`, `web/src/camera/overlay.ts:188–220`.
- All five current looks need a live source, **Camera picture shown**, and a decoded frame. **Camera picture hidden** still allows masks to work. **corner** shows the whole camera in a circle without segmentation. `web/src/ui/Overlay.tsx:264–289`, `web/src/camera/overlay.ts:35–65,88–94,217–224`, `web/src/camera/camera.ts:177–180`.
- The main bar reappears on mouse movement or a keypress and auto-hides after 2.5 s. A focused input/select/textarea, modifier chords, key repeats or a pending safe-start pick block the physical hotkey. A mapped MIDI pad uses the same handler and shares the editor guard. `web/src/ui/Overlay.tsx:25,175–189`, `web/src/app.ts:275–282`, `web/src/midi.ts:26–30`, `web/src/ui/Midi.tsx:31`.

## §2 Editors and recovery

- Both editors suppress the drawn overlay and hide the normal toolbar. The `L` scene dropdown cuts to the chosen scene and blurs the select while keeping the editor open. A second `L` closes the scene editor. `G`, `Esc`, or the shader editor's close action closes the shader editor. An enabled overlay resumes after leaving the editor once the source is ready. `web/src/editor/Editor.tsx:49–54,120–122`, `web/src/app.ts:262–298`, `web/src/editor/Shader.tsx:501–504`, `web/src/ui/Overlay.tsx:209–221`, `web/src/camera/overlay.ts:81–95,217–224`.
- The same applies to **L → All → Galaxy Trip**. The library button calls `director.cut(d.id)` and leaves the editor open. `web/src/editor/Library.tsx:109–117`.
- Lead Chrome check on `295d5dd` with a test video. The toolbar and C both switched the overlay. It survived scene changes, disappeared in G and worked after reopening the camera. See `scratchpad/camera-hotkey-295d5dd/` and `agents/STATE.md` for commands and the old menu check limitation.
