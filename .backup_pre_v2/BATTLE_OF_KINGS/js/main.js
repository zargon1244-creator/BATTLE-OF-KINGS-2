/**
 * BATTLE OF KINGS — Application Bootstrap
 */
document.addEventListener('DOMContentLoaded', function () {
  if (window.BOK && window.BOK.Game) {
    window.BOK.Game.init();
  }
  if (window.BOK && window.BOK.Loading) {
    window.BOK.Loading.start();
  }
});
