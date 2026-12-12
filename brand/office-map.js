(() => {
  const container = document.getElementById('office-map');
  function loadMap() {
    let denied = false;
    window.navermap_authFailure = () => {
      denied = true;
      container.hidden = true;
    };
    const sdk = document.createElement('script');
    sdk.onload = () => {
      const maps = window.naver?.maps;
      if (denied || !maps) return;
      try {
        const office = new maps.LatLng(37.6397674, 127.1240078);
        container.hidden = false;
        const map = new maps.Map(container, {
          center: office, zoom: 16, zoomControl: true, scrollWheel: false
        });
        new maps.Marker({ map, position: office, title: '재무해결사 회계사사무소' });
      } catch {
        container.hidden = true;
      }
    };
    sdk.src = 'https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId='
      + encodeURIComponent(container.dataset.clientId);
    document.head.append(sdk);
  }
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      observer.disconnect();
      loadMap();
    }
  });
  observer.observe(container.closest('.office-location'));
})();
