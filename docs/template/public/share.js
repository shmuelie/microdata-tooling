const shareButton = document.getElementById('share-page-btn');

if (shareButton && typeof navigator.share === 'function') {
  shareButton.hidden = false;

  shareButton.addEventListener('click', async () => {
    const shareData = {
      title: shareButton.dataset.shareTitle || document.title,
      text: shareButton.dataset.shareText || '',
      url: shareButton.dataset.shareUrl || window.location.href
    };

    try {
      await navigator.share(shareData);
    } catch (error) {
      if (error && error.name === 'AbortError') {
        return;
      }
      throw error;
    }
  });
}
