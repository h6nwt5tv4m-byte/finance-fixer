// Existing links into the reader retain their book, chapter, edition and scroll target.
if (location.hash || ['book', 'chapter', 'version', 'range'].some(key => new URLSearchParams(location.search).has(key))) {
  if (location.hash !== '#start-reading') location.replace('./read.html' + location.search + location.hash);
}
