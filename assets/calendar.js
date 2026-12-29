const grid = document.getElementById('calendarGrid');
const title = document.getElementById('monthTitle');
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const easternDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric',
});
const easternTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit',
});
const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });

function dateParts(date) {
  return Object.fromEntries(easternDate.formatToParts(date)
    .filter(({ type }) => type !== 'literal')
    .map(({ type, value }) => [type, Number(value)]));
}

function calendarText(text) {
  return text.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[;,]/g, '\\$&');
}

function calendarTimestamp(date) {
  return date.toISOString().replace(/[-:]|\.\d{3}/g, '');
}

function foldCalendarLine(line) {
  const encoder = new TextEncoder();
  let folded = '';
  let bytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > 75) {
      folded += '\r\n ';
      bytes = 1;
    }
    folded += character;
    bytes += size;
  }
  return folded;
}

function setupSpecialEvent(card) {
  const name = card.querySelector('h3').textContent.trim();
  const start = new Date(card.querySelector('time:not([data-event-end])').dateTime);
  const end = card.querySelector('[data-event-end]');
  const location = card.querySelector('[data-event-location]').textContent.trim();
  const details = card.querySelector('[data-event-details]')?.innerText.trim();
  const registration = card.querySelector('[data-event-registration]')?.href;
  const description = [details, registration && `Registration: ${registration}`].filter(Boolean).join('\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//New Dimension Church of Northeast//Events//EN',
    'BEGIN:VEVENT',
    `UID:${card.id}@ndnortheast.org`,
    `DTSTAMP:${calendarTimestamp(new Date())}`,
    `DTSTART:${calendarTimestamp(start)}`,
    ...(end ? [`DTEND:${calendarTimestamp(new Date(end.dateTime))}`] : []),
    `SUMMARY:${calendarText(name)}`,
    `LOCATION:${calendarText(location)}`,
    ...(description ? [`DESCRIPTION:${calendarText(description)}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  const file = new Blob([lines.map(foldCalendarLine).join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
  const download = card.querySelector('[data-event-download]');
  download.href = URL.createObjectURL(file);
  download.download = `${card.id}.ics`;
  download.hidden = false;
  return { card, name, start, ...dateParts(start) };
}

const specialEvents = Array.from(document.querySelectorAll('#calendarSpecials .calendar-special'), setupSpecialEvent)
  .sort((left, right) => left.start - right.start);
const specialList = document.getElementById('calendarSpecials');
specialList.append(...specialEvents.map(({ card }) => card));

const today = dateParts(new Date());
let year = today.year;
let month = today.month - 1;
const linkedEvent = specialEvents.find(({ card }) => `#${card.id}` === window.location.hash);
if (linkedEvent) {
  year = linkedEvent.year;
  month = linkedEvent.month - 1;
}

function recurringEvents(weekday, day, days) {
  const last = day + 7 > days;
  const week = Math.ceil(day / 7);
  const events = [];
  if (weekday === 0) {
    events.push('11:45 AM · Spiritual Empowerment', '12:10 PM · Worship Service');
    if (week === 1 || week === 3) events.push('Mentoring with the Master · Youth');
    if (last) events.push('Youth & Young Adult Ministry');
  }
  if (weekday === 3) {
    if (last) events.push('Home Study · Last Wednesday');
    else events.push('6:00 PM · Intercessory Prayer', '6:30 PM · Bible Life Class');
  }
  return events;
}

// Use Eastern civil dates and UTC calendar arithmetic, not 24-hour durations.
const upcomingDateLabel = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric',
});
const upcomingDayLabel = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric',
});
let upcomingRenderedDate = null;

function civilDate({ year, month, day }) {
  return new Date(Date.UTC(year, month - 1, day));
}

function cloneUpcomingSpecial(event) {
  // Clone the already-configured download and any registration links.
  // Keep all original IDs and fragment targets on the monthly cards.
  const card = event.card.cloneNode(true);
  card.hidden = false;
  card.removeAttribute('id');
  card.removeAttribute('tabindex');
  card.removeAttribute('aria-labelledby');
  card.setAttribute('aria-label', event.name);
  for (const element of card.querySelectorAll('[id]')) element.removeAttribute('id');
  return card;
}

function renderUpcoming(now = new Date()) {
  const section = document.getElementById('upcomingEvents');
  if (!section) return;
  const first = civilDate(dateParts(now));
  if (upcomingRenderedDate === first.getTime()) return;

  const last = new Date(first);
  last.setUTCDate(last.getUTCDate() + 6);
  document.getElementById('upcomingRange').textContent =
    `${upcomingDateLabel.format(first)} – ${upcomingDateLabel.format(last)}`;

  const specials = specialEvents.filter(event => {
    const day = civilDate(event);
    return day >= first && day <= last;
  });
  document.getElementById('upcomingSpecials').replaceChildren(...specials.map(cloneUpcomingSpecial));
  document.getElementById('upcomingEmpty').hidden = specials.length !== 0;

  const regular = document.createDocumentFragment();
  for (let offset = 0; offset < 7; offset++) {
    const date = new Date(first);
    date.setUTCDate(date.getUTCDate() + offset);
    const days = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    const events = recurringEvents(date.getUTCDay(), date.getUTCDate(), days);
    if (!events.length) continue;

    const group = document.createElement('div');
    group.className = 'upcoming-regular-day';
    const heading = document.createElement('h4');
    heading.textContent = upcomingDayLabel.format(date);
    const list = document.createElement('ul');
    for (const event of events) {
      const item = document.createElement('li');
      item.textContent = event;
      list.append(item);
    }
    group.append(heading, list);
    regular.append(group);
  }
  const hasRegular = regular.childNodes.length > 0;
  document.getElementById('upcomingRegularGrid').replaceChildren(regular);
  document.getElementById('upcomingRegular').hidden = !hasRegular;
  section.hidden = false;
  upcomingRenderedDate = first.getTime();
}

function specialEventLink(event) {
  const link = document.createElement('a');
  link.className = 'calendar-event calendar-event-special';
  link.href = `#${event.card.id}`;
  const label = `${easternTime.format(event.start)} · ${event.name}`;
  link.setAttribute('aria-label', `Special event: ${label}`);
  const full = document.createElement('span');
  full.className = 'calendar-event-full';
  full.textContent = `Special event: ${label}`;
  const compact = document.createElement('span');
  compact.className = 'calendar-event-compact';
  compact.textContent = 'Special event';
  link.append(full, compact);
  return link;
}

function render() {
  title.textContent = monthLabel.format(new Date(year, month, 1));
  const monthlySpecials = specialEvents.filter(event => event.year === year && event.month === month + 1);
  for (const event of specialEvents) event.card.hidden = !monthlySpecials.includes(event);

  const cells = document.createDocumentFragment();
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  for (let blank = 0; blank < first; blank++) {
    const cell = document.createElement('div');
    cell.className = 'calendar-empty';
    cells.append(cell);
  }
  for (let day = 1; day <= days; day++) {
    const weekday = (first + day - 1) % 7;
    const recurring = recurringEvents(weekday, day, days);
    const specials = monthlySpecials.filter(event => event.day === day);
    const cell = document.createElement('div');
    cell.className = 'calendar-day';
    if (recurring.length) cell.classList.add('has-events');
    if (specials.length) cell.classList.add('has-special-event');
    const number = document.createElement('strong');
    number.textContent = day;
    cell.append(number);
    for (const event of recurring) {
      const entry = document.createElement('div');
      entry.className = 'calendar-event';
      entry.textContent = event;
      cell.append(entry);
    }
    cell.append(...specials.map(specialEventLink));
    cell.setAttribute('aria-label', `${weekdays[weekday]} ${day}`);
    cells.append(cell);
  }
  grid.replaceChildren(cells);
}

function moveMonth(offset) {
  const target = new Date(year, month + offset, 1);
  year = target.getFullYear();
  month = target.getMonth();
  render();
}

document.getElementById('prevMonth').addEventListener('click', () => moveMonth(-1));
document.getElementById('nextMonth').addEventListener('click', () => moveMonth(1));
render();
renderUpcoming();
// Refresh the seven-day window when the Eastern date changes, without
// disturbing the selected month or rebuilding the cards during interaction.
window.setInterval(renderUpcoming, 60_000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) renderUpcoming();
});
