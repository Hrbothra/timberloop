const params = new URLSearchParams(location.search)
const site = params.get('site') || 'This site'
const mode = params.get('mode')
document.querySelector('#reason').textContent = mode === 'allow'
  ? `${site} is not on your allowed list for this focus session.`
  : `${site} is on your blocked list for this focus session.`
document.querySelector('#back').addEventListener('click', () => history.back())
