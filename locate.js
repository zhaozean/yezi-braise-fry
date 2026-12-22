const start = document.querySelector('#start');
const copy = document.querySelector('#copy');
const status = document.querySelector('#status');
const field = document.querySelector('#position');

start.addEventListener('click', () => {
  if (!window.isSecureContext || !navigator.geolocation) {
    status.textContent = '请用手机浏览器打开 HTTPS 地址，或用高德坐标拾取器手动标注。';
    return;
  }
  start.disabled = true;
  copy.hidden = true;
  copy.textContent = '复制坐标';
  document.querySelector('#result').hidden = true;
  status.textContent = '正在等待定位，请保持在取餐位置。';
  let best = null;
  let watch;
  let timer;
  function finish(message) {
    navigator.geolocation.clearWatch(watch);
    clearTimeout(timer);
    start.disabled = false;
    status.textContent = message;
  }
  watch = navigator.geolocation.watchPosition(({ coords }) => {
    if (!best || coords.accuracy < best.accuracy) {
      best = coords;
      field.value = `${coords.longitude.toFixed(7)},${coords.latitude.toFixed(7)}`;
      document.querySelector('#result').hidden = false;
      copy.hidden = false;
      status.textContent = `当前最小位置误差约 ${Math.ceil(coords.accuracy)} 米，仍在采集…`;
    }
    if (best.accuracy <= 8) finish(`采集完成，设备报告的位置误差约 ${Math.ceil(best.accuracy)} 米。`);
  }, error => {
    if (error.code === error.PERMISSION_DENIED) finish('定位权限未开启。请检查浏览器和系统的位置权限。');
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 22000 });
  timer = setTimeout(() => {
    finish(best
      ? `采集完成，设备报告的最小位置误差约 ${Math.ceil(best.accuracy)} 米。可站到空旷处重试。`
      : '暂未取得坐标，可移到空旷处重试或手动在地图上标注。');
  }, 25000);
});

copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(field.value);
    copy.textContent = '已复制';
  } catch {
    field.focus();
    field.select();
    status.textContent = '请长按坐标手动复制。';
  }
});

