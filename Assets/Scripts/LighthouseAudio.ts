/**
 * LighthouseAudio — plays the generated SFX from points in the world (spatial audio).
 *
 * Owns: a small pool of audio sources under its own SceneObject; `playAt(clip, worldPos)`
 * moves a free source to the point and plays. Interactive cues use LowLatency playback.
 * Keeps a short log of what played where (`history`), which the LEAF scenarios read to check
 * "a chime plays from the star's position" — sound itself can't be asserted in a test.
 * Expects: the AudioListener on the Camera Object (added by the scene bootstrap).
 * Must not: decide when to play anything; LighthouseMain does.
 */
export type ClipName = "StartChime" | "StarChime" | "CueChime" | "MissedTone" | "AttentionTone" | "ButtonConfirm";

const CLIPS: { [k in ClipName]: AudioTrackAsset } = {
  StartChime: requireAsset("../GeneratedSFX/StartChime.wav") as AudioTrackAsset,
  StarChime: requireAsset("../GeneratedSFX/StarChime.wav") as AudioTrackAsset,
  CueChime: requireAsset("../GeneratedSFX/CueChime.wav") as AudioTrackAsset,
  MissedTone: requireAsset("../GeneratedSFX/MissedTone.wav") as AudioTrackAsset,
  AttentionTone: requireAsset("../GeneratedSFX/AttentionTone.wav") as AudioTrackAsset,
  ButtonConfirm: requireAsset("../GeneratedSFX/ButtonConfirm.wav") as AudioTrackAsset,
};

export interface PlayRecord {
  clip: ClipName;
  pos: vec3;
  time: number;
}

@component
export class LighthouseAudio extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">LighthouseAudio – spatial chimes and tones</span>')
  @ui.separator
  @ui.group_start("Settings")
  @input
  @hint("Volume of every chime and tone")
  @widget(new SliderWidget(0, 1, 0.05))
  volume: number = 0.9;

  @input
  @hint("Turn spatial audio off to hear every sound centred (debugging)")
  spatial: boolean = true;
  @ui.group_end

  readonly history: PlayRecord[] = [];
  private pool: { obj: SceneObject; audio: AudioComponent }[] = [];
  private warned: boolean = false;

  onAwake() {
    for (let i = 0; i < 8; i++) {
      const obj = global.scene.createSceneObject("AudioSource" + i);
      obj.setParent(this.getSceneObject());
      const audio = obj.createComponent("Component.AudioComponent") as AudioComponent;
      audio.playbackMode = Audio.PlaybackMode.LowLatency;
      if (this.spatial) {
        audio.spatialAudio.enabled = true;
        audio.spatialAudio.positionEffect.enabled = true;
      }
      this.pool.push({ obj, audio });
    }
  }

  playAt(clip: ClipName, worldPos: vec3, volumeScale: number = 1): void {
    let src = this.pool.find((p) => !p.audio.isPlaying());
    if (!src) src = this.pool[0];
    src.obj.getTransform().setWorldPosition(worldPos);
    if (src.audio.isPlaying()) src.audio.stop(false); // stop() throws on a never-played source
    src.audio.audioTrack = CLIPS[clip];
    src.audio.volume = this.volume * volumeScale;
    try {
      src.audio.play(1);
    } catch (e) {
      // Retry once without spatial audio; never let a sound failure stop the Lens.
      try {
        src.audio.spatialAudio.enabled = false;
        src.audio.play(1);
        if (!this.warned) print("LighthouseAudio: spatial play failed, played centred instead: " + e);
      } catch (e2) {
        if (!this.warned) print("LighthouseAudio: could not play " + clip + ": " + e2);
      }
      this.warned = true;
    }
    this.history.push({ clip, pos: worldPos, time: getTime() });
    if (this.history.length > 200) this.history.shift();
  }

  /** Most recent play of `clip`, or null. */
  last(clip: ClipName): PlayRecord | null {
    for (let i = this.history.length - 1; i >= 0; i--) if (this.history[i].clip === clip) return this.history[i];
    return null;
  }

  countSince(clip: ClipName, since: number): number {
    return this.history.filter((h) => h.clip === clip && h.time >= since).length;
  }
}
