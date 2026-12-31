// 纯 Web Audio API 合成细腻的纸张沙沙翻页音效（无外部音频文件依赖）
let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * 模拟实体书手工翻页时纸张摩擦、轻扬与落页的轻微沙沙声
 */
export function playPaperFlipSound(intensity: "soft" | "normal" = "normal") {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const duration = intensity === "soft" ? 0.16 : 0.28;
    const sampleRate = ctx.sampleRate;
    const bufferLength = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferLength, sampleRate);
    const data = buffer.getChannelData(0);

    // 生成带平滑包络的粉红/白噪声混合，模拟纸面纤维摩擦声
    let lastOut = 0;
    for (let i = 0; i < bufferLength; i++) {
      const t = i / bufferLength;
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.08 * white) / 1.08;
      // 前半段起页略快，中段滑过最明显，尾段轻落衰减
      const attack = Math.min(1, t / 0.18);
      const decay = Math.pow(1 - t, 1.85);
      const swell = 0.65 + 0.35 * Math.sin(t * Math.PI);
      data[i] = (lastOut * 2.2 + white * 0.25) * attack * decay * swell;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    // 带通滤波器，让声音落在温暖干爽的纸张摩擦频段（1100Hz -> 700Hz 下滑模拟落页）
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(intensity === "soft" ? 1350 : 1250, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(620, ctx.currentTime + duration);
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    const peakGain = intensity === "soft" ? 0.05 : 0.085;
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(peakGain, ctx.currentTime + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start();
    noise.stop(ctx.currentTime + duration + 0.02);
  } catch {
    // 浏览器自动播放策略阻止时静默忽略
  }
}
