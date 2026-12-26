// Switches for parts that the extension cannot turn off itself. The Start page, grades, study guides, login and hotkeys
// have their own setting. runModule() in util.js reads `module-<name>`; style.js reads `module-style`.
export default {
  id: 'modules',
  description: 'Herlaad Magister om een wijziging overal door te voeren.',
  settings: [
    {
      id: 'module-style',
      title: 'Magister zelf opmaken',
      subtitle: 'Uitzetten als een pagina van Magister er stuk uitziet. De onderdelen van Study Tools houden hun opmaak.',
      default: true
    },
    { id: 'module-books', title: 'Leermiddelen hernoemen', default: true },
    { id: 'module-wrapped', title: 'Study Tools Wrapped', subtitle: 'Jaaroverzicht, alleen in de zomer.', default: true },
    { id: 'module-announcements', title: 'Mededelingen van de maker', default: true }
  ]
};
