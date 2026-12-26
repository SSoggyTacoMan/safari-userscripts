// The parts of Zermelo's timetable that uitval touches, as in front end 26.12.1: class names, colours, day and week view.
export const ZERMELO = 'https://school.zportal.nl';

function app() {
  let week = 52;
  let view = 'dag';
  const lesson = (subject, classes = 'enrolledMandatory lesson') => {
    const kind = view === 'dag' ? 'appointmentItem' : 'compactAppointmentItem';
    return `<div class="${kind} ${classes}"><div class="appointmentBlock">${subject}</div></div>`;
  };
  const render = () => {
    document.querySelector('#app').innerHTML = `<h1>Week ${week}</h1>${lesson('wi')}${lesson('ne', 'enrolledMandatory lesson scheduleInfoAvailable')}${lesson('gs', 'enrolledMandatory cancelled free lesson studentConflict')}<div class="appointmentList">geen les</div>`;
  };
  document.querySelector('nav').addEventListener('click', ({ target }) => {
    if (target.id === 'next') week += 1;
    else view = target.id;
    history.pushState({}, '', `#week=${week}`);
    setTimeout(render, 50);
  });
  // Selecting a lesson only adds a class, on top of what is there.
  document.querySelector('#app').addEventListener('click', ({ target }) => target.closest('[class*="ppointmentItem"]')?.classList.add('selectedItem'));
  render();
}

export const PAGE = {
  contentType: 'text/html; charset=utf-8',
  body: `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Zermelo</title><style>
  .appointmentBlock { background: rgb(255, 255, 255) }
  .free.cancelled .appointmentBlock { background: rgb(251, 225, 225) }
</style></head><body><nav><button id="next">Volgende week</button><button id="dag">Dag</button><button id="week">Week</button></nav><input><div id="app"></div><script>(${app})();</script></body></html>`
};
