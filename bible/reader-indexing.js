// Keep the original query and scroll target when opening an existing reader bookmark.
if (location.search || (location.hash && location.hash !== '#start-reading')) {
  location.replace('./read.html' + location.search + location.hash);
}
