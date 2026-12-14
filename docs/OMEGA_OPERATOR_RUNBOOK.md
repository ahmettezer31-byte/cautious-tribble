## 5 saatlik yayın hedefi

- Yayını başlatmadan önce Android telefonu şarja bağla; mümkünse kararlı Wi-Fi kullan.
- Android Ayarlar > Uygulamalar > kullandığın tarayıcı > Pil bölümünde arka plan kısıtlamasını kapat veya sınırsız kullanım seçeneğini aç (menü adı telefona göre değişebilir).
- Tarayıcı sekmesini kapatma, başka uygulamaya geçip uzun süre bekletme ve ekran kilidini devreye sokma. Sayfadaki ekran kilidi talebi desteklenirse ekran açık kalır.
- Önce TikTok LIVE'ı kendin başlat, sonra OMEGA bağlantısını ve medya kaynağını kur, son olarak RTMP aktarımını başlat.
- Paneldeki sayaç beş saatlik hedefe kalan süreyi gösterir. Beş saat dolunca aktarımı otomatik kesmez.
- Bu sayaç kesintisiz yayın garantisi değildir. Mobil internet, TikTok, tarayıcı, telefon sıcaklığı, pil ve barındırma sunucusu kaynaklı kesintiler olabilir.

# OMEGA operator runbook

This guide describes the real operating sequence. A green panel indicator means only the check named by that indicator passed; it does not mean TikTok has started a broadcast.

## One-time server configuration

Set these values in the hosting provider's private environment-variable settings. Never commit real values to GitHub and never paste API keys, TikTok stream keys, or the studio token into chat.

Required for private panel access:
- `OMEGA_ADMIN_TOKEN`: a long random secret (at least 32 characters; generate 32 random bytes with `openssl rand -hex 32`).
- `TIKTOK_USERNAME=2kafadaralsat`: the public TikTok username to monitor.

For AI dialogue, configure all three:
- `AI_API_URL`: OpenAI-compatible chat-completions endpoint.
- `AI_API_KEY`: provider key, stored only as a server secret.
- `AI_MODEL`: model identifier accepted by that endpoint.

For streaming, configure:
- `MEDIAMTX_PUBLIC_URL`: public HTTPS base URL of the MediaMTX WebRTC endpoint.
- A Docker-capable host with MediaMTX and FFmpeg, using the repository's compose and streaming deployment files.

Optional cloud TTS:
- `TTS_API_KEY` (or `OPENAI_API_KEY`), plus optional `TTS_API_URL`, `TTS_MODEL`, `TTS_VOICE_ALI`, and `TTS_VOICE_VELI`.
- Without a cloud key, the Docker image attempts its local Turkish eSpeak NG voice. Browser speech is only a local fallback and is not sent to TikTok.

## Every broadcast session

1. Start a public TikTok LIVE manually in the TikTok app. This project does not start a TikTok LIVE session through an official TikTok API.
2. Open the deployed OMEGA panel over HTTPS and unlock it with the private studio token.
3. Confirm the TikTok connection status. The current comment/gift listener uses the unofficial `tiktok-live-connector` Webcast client and can stop working if TikTok changes its protocol.
4. Confirm the security, storage, AI and TTS readiness checks. The app must report a writable persistent data directory and a strong owner token. If AI is not configured, automatic AI dialogue is unavailable; do not treat status text or sample copy as real audience activity.
5. Select the two character images or rigged GLB/GLTF models on the device.
6. Connect the microphone/media publisher and confirm the WebRTC connection.
7. Only if TikTok has provided RTMP server details and stream key to the account, enter them in the private panel and start the FFmpeg relay.
8. Verify the broadcast in TikTok itself. A running FFmpeg process is not proof that TikTok accepted or displayed the stream.

## LIVE event continuity and duplicate protection

- The authenticated SSE stream assigns IDs to retained provider events. When the browser reconnects, the server replays events after the last received ID.
- If a reconnect cursor has expired from the bounded event history, the server sends the latest retained window (up to 100 events) rather than silently returning an empty replay.
- The browser ignores event IDs it has already processed in the current page session. The server also deduplicates provider follow/share/like IDs where TikTok supplies a stable message ID; comments use a short duplicate-text window and gifts use provider message IDs when available.
- Provider events without a stable ID are not suppressed by guessed identity. This avoids silently dropping legitimate repeated actions.

## Privacy and safety

- The studio token is stored server-side, must be at least 32 characters, and is exchanged for a short-lived HttpOnly session cookie. Data snapshots are written to a temporary file and atomically renamed.
- TikTok password, OTP, and session cookies are not requested by this app.
- The RTMP stream key is sent only to the authenticated server endpoint and is cleared from the visible input after a successful start response.
- Real comments, gifts, follows, and shares come from incoming Webcast events. If no event arrives, the panel must show no event.
- Viewer memory is retained for up to 30 days and is limited to a bounded set of recent profiles. Avoid adding personal or sensitive details to viewer notes.
- Do not expose the private panel or its session token publicly.

## 7/24 expectations

A phone browser is not a reliable 24/7 media encoder: Android may suspend tabs, microphone access, or network activity. Continuous operation requires an always-on server, persistent storage, stable MediaMTX/FFmpeg services, valid TikTok RTMP access, and monitoring. Even then, platform-side interruptions cannot be guaranteed away.
