/* The trip types. Each has a painting (img/themes/<key>.jpg) and colours taken from it. Used by the app and by the question page. */
var THEMES = {
  beach:  { page: '#fbf4e6', deep: '#1c4a63', accent: '#e2623f', gold: '#f0b24a', tint: '#e3f1f0', line: '#eadfc8', mood: 'Sun, sand and salt air' },
  snow:   { page: '#1f2a5c', deep: '#27407a', accent: '#d9603f', gold: '#f3c15c', tint: '#e6edf8', line: '#dfe5f0', night: 1, mood: 'Snow, skis and something warm to drink' },
  lake:   { page: '#f8f2e7', deep: '#2f4a3c', accent: '#d2553c', gold: '#eeb04e', tint: '#e5efe6', line: '#e6dcc8', mood: 'Dock days and campfire nights' },
  city:   { page: '#f7f1ea', deep: '#3a3158', accent: '#d8553f', gold: '#f0b24a', tint: '#ece8f4', line: '#e6dccf', mood: 'Bright lights and good food' },
  desert: { page: '#fbf1e2', deep: '#7a3b22', accent: '#d9622f', gold: '#f0b24a', tint: '#f7e8d6', line: '#ecdcc2', mood: 'Red rock and big skies' },
  tropic: { page: '#f6fbf5', deep: '#0f5a5e', accent: '#e85a45', gold: '#f4b942', tint: '#dff3ee', line: '#d8eadc', mood: 'Palm trees and warm water' },
  europe: { page: '#fbf3e8', deep: '#4b3a5a', accent: '#c9523f', gold: '#eab04a', tint: '#f1e8ee', line: '#eadccb', mood: 'Cobblestones and long lunches' },
  park:   { page: '#1f2456', deep: '#33307a', accent: '#e0553f', gold: '#f6c453', tint: '#ebe8f7', line: '#e2def0', night: 1, mood: 'Rides, lights and treats' },
  wine:   { page: '#fbf4e4', deep: '#4a3a23', accent: '#b9462f', gold: '#e9b04a', tint: '#f0ead6', line: '#e8dcc0', mood: 'Slow days and long tables' },
  road:   { page: '#f8f4ea', deep: '#27475a', accent: '#cf5a3a', gold: '#efb44c', tint: '#e4eef0', line: '#e6dece', mood: 'Windows down, snacks up front' },
  camp:   { page: '#172048', deep: '#243a6b', accent: '#e0683f', gold: '#f5c35a', tint: '#e7ecf6', line: '#dde3ee', night: 1, mood: 'Campfires and a sky full of stars' },
  cruise: { page: '#f8f3ea', deep: '#1d4268', accent: '#dd5a43', gold: '#f1b54b', tint: '#e3edf5', line: '#e5dccc', mood: 'Sea days and new ports' },
  xmas:   { page: '#1e2654', deep: '#27356f', accent: '#c4243a', gold: '#e9b94e', tint: '#e9edf8', line: '#dfe4f1', night: 1, mood: 'All together, all in one place' }       /* One Holiday's Christmas */
};
