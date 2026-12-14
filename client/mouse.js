import { config, save } from './audio.js'

export function mouseControls() {
  return `<div class="mousePrefs">
    <label class="sensitivity">Mouse sensitivity <output>${config.sensitivity}×</output>
      <input type="range" min=".2" max="3" step=".1" value="${config.sensitivity}">
    </label>
    <label class="invert"><span>Invert mouse Y<span>Pull back to look up in Pulse Arena</span></span>
      <input type="checkbox" role="switch" aria-label="Invert mouse Y" ${config.invertY ? 'checked' : ''}>
    </label>
  </div>`
}
export function bindMouseControls(root) {
  root.querySelector('.sensitivity input').oninput = (e) => {
    config.sensitivity = Number(e.target.value)
    root.querySelector('.sensitivity output').textContent = config.sensitivity + '×'
    save()
  }
  root.querySelector('.invert input').onchange = (e) => {
    config.invertY = e.target.checked
    save()
  }
}
