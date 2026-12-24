/* The microphone in the header of every page. It opens the question panel, which is loaded on the first click. */
(function () {
  'use strict';
  var A = window.ADH, H = window.HUB, D = document, bell = D.getElementById('hubBell');
  if (!A || !H || !bell || D.getElementById('hubAsk')) return;
  Object.assign(A.icons.paths, {
    mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6',
    speaker: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11',
    mute: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
    halt: 'M6 6h12v12H6zM6 7.5h12M6 9h12M6 10.5h12M6 12h12M6 13.5h12M6 15h12M6 16.5h12'
  });
  var b = D.createElement('button'); b.type = 'button'; b.id = 'hubAsk'; b.className = 'ui-iconbtn'; b.innerHTML = A.icon('mic');
  b.setAttribute('aria-label', 'Ask the project'); b.setAttribute('data-tip', 'Ask the project'); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', 'askPanel');
  bell.parentNode.insertBefore(b, bell);
  b.addEventListener('click', function () {
    if (A.tip) A.tip.hide(); if (b.getAttribute('aria-busy')) return; b.setAttribute('aria-busy', 'true');
    H.loadModule('ask').then(function (m) { m.toggle({ hear: true }); }, function () { A.toast('The question panel could not be opened. Reload the page and try again.', { tone: 'crit' }); }).then(function () { b.removeAttribute('aria-busy'); });
  });
})();
