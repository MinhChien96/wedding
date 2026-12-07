// Nhạc nền thiệp: phát tiếng của video YouTube (link đặt ở trang quản trị), khung video được ẩn đi.

export function parseYouTubeId(url) {
  if (!url) return '';
  const m = String(url).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  return m ? m[1] : /^[\w-]{11}$/.test(url) ? url : '';
}

// Trình duyệt trong app trên iPhone (Zalo, Messenger, Facebook…) không cho video phát ngay trong trang:
// gọi phát là video YouTube bật toàn màn hình. Nhận biết: iOS mà User-Agent không có "Safari/"
// (Safari, Chrome, Firefox, Edge trên iOS đều có; khung web trong app thì không).
export const inAppIOS = (() => {
  try {
    const ua = navigator.userAgent || '';
    const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return ios && !/Safari\//.test(ua);
  } catch { return false; }
})();

let ytP = null;
export function loadYT() {
  return (ytP ||= new Promise((resolve, reject) => {
    if (window.YT?.Player) { resolve(window.YT); return; }
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { ytP = null; reject(new Error('script')); };
    document.head.append(s);
  }));
}

export class YTAudio {
  constructor(url, volume = 70) {
    this.id = parseYouTubeId(url);
    this.volume = volume;
    this.ok = false;
    this.failed = !this.id || inAppIOS; // trong app trên iPhone → dùng nhạc dự phòng, không mở video
    this.want = false; // người dùng muốn nghe
    this.played = false; // đã thực sự phát được ít nhất một lần
    this.onFail = null;
    this.onStop = null; // nhạc bị dừng từ bên ngoài (khách đóng video, tạm dừng ở màn hình khoá…)
  }

  // Tạo sẵn trình phát (chưa phát) để lần chạm đầu tiên phát được ngay – iOS chỉ cho phát trong thao tác của người dùng
  load() {
    if (this.failed || this.box) return;
    this.box = document.createElement('div');
    this.box.className = 'yt-audio';
    this.box.setAttribute('aria-hidden', 'true');
    const holder = document.createElement('div');
    this.box.append(holder);
    document.body.append(this.box);
    this.timer = setTimeout(() => { if (!this.ok) this.fail('timeout'); }, 15000);
    loadYT().then((YT) => {
      if (this.failed) return;
      this.player = new YT.Player(holder, {
        width: 200,
        height: 200,
        videoId: this.id,
        playerVars: { autoplay: 0, loop: 1, playlist: this.id, controls: 0, playsinline: 1, rel: 0, disablekb: 1, iv_load_policy: 3, fs: 0 },
        events: {
          onReady: () => {
            clearTimeout(this.timer);
            this.ok = true;
            this.player.setVolume(this.volume);
            if (this.want) this.play();
          },
          onStateChange: (e) => {
            if (e.data === YT.PlayerState.PLAYING) this.played = true;
            if (e.data === YT.PlayerState.ENDED) { this.player.seekTo(0); this.player.playVideo(); }
            // Đang phát mà bị dừng không phải do thiệp (khách đóng video toàn màn hình, bấm dừng ở màn hình khoá)
            // → coi như khách tắt nhạc, không tự phát lại ở lần chạm sau (tránh video bật lên liên tục khi cuộn)
            if (e.data === YT.PlayerState.PAUSED && this.want && this.played) {
              this.want = false;
              this.onStop?.();
            }
          },
          onError: (e) => this.fail(e.data),
        },
      });
    }, () => this.fail('script'));
  }

  play() {
    this.want = true;
    if (!this.ok) { this.load(); return; }
    this.player.unMute();
    this.player.setVolume(this.volume);
    this.player.playVideo();
  }

  pause() {
    this.want = false;
    if (this.ok) this.player.pauseVideo();
  }

  // Trình duyệt chặn lần phát đầu (chạm khi trình phát chưa sẵn sàng) → thử lại ở lần chạm kế tiếp
  kick() {
    if (this.want && this.ok && this.player.getPlayerState?.() !== 1) this.play();
  }

  fail(reason) {
    if (this.failed) return;
    console.warn('YouTube music unavailable:', reason);
    this.failed = true;
    this.ok = false;
    clearTimeout(this.timer);
    try { this.player?.destroy(); } catch { /* bỏ qua */ }
    this.box?.remove();
    this.onFail?.(reason);
  }
}

// Nhạc nền từ file nhạc đặt trên web (public/music/…): phát được ở mọi trình duyệt, kể cả Zalo/Messenger trên iPhone.
// Cùng cách dùng với YTAudio: load() / play() / pause() / kick(), lỗi thì gọi onFail, bị dừng từ ngoài thì onStop.
export class FileAudio {
  constructor(src, volume = 70) {
    this.src = src;
    this.volume = volume;
    this.failed = !src;
    this.want = false;
    this.played = false;
    this.onFail = null;
    this.onStop = null;
  }

  load() {
    if (this.failed || this.el) return;
    const a = (this.el = new Audio());
    a.loop = true;
    a.preload = 'auto';
    a.volume = Math.min(1, this.volume / 100);
    a.addEventListener('playing', () => { this.played = true; });
    // Đang phát mà bị dừng không phải do thiệp (bấm dừng ở màn hình khoá, cuộc gọi đến…) → coi như khách tắt nhạc
    a.addEventListener('pause', () => { if (this.want && this.played) { this.want = false; this.onStop?.(); } });
    a.addEventListener('error', () => this.fail(a.error?.code || 'error'));
    a.src = this.src;
  }

  play() {
    this.want = true;
    this.load();
    if (this.failed) return;
    // Trình duyệt chặn phát khi chưa có thao tác chạm → thử lại ở lần chạm sau (kick)
    this.el.play()?.catch?.(() => {});
  }

  pause() {
    this.want = false;
    this.el?.pause();
  }

  kick() {
    if (this.want && this.el && this.el.paused && !this.failed) this.play();
  }

  fail(reason) {
    if (this.failed) return;
    console.warn('Music file unavailable:', reason);
    this.failed = true;
    this.want = false;
    try { this.el?.pause(); this.el?.removeAttribute('src'); } catch { /* bỏ qua */ }
    this.onFail?.(reason);
  }
}
