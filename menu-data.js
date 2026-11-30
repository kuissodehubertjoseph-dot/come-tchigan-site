/* =========================================================
   CARTE PAR DÉFAUT — utilisée tant que le gérant n'a pas
   enregistré sa propre carte depuis le tableau de bord (admin.html)
   =========================================================
 *  price   : prix unique
 *  options : prix selon la taille / portion
 *  available: false => affiché « Épuisé »
 */
window.DEFAULT_MENU = [
  { id: 'mouton', title: 'Délices du Mouton', icon: 'fa-drumstick-bite', items: [
    { id: 'mouton', name: 'Viande de Mouton', price: 2000 },
  ]},
  { id: 'volailles', title: 'Volailles à la Broche', icon: 'fa-fire-flame-curved', items: [
    { id: 'aileron', name: 'Aileron', options: [2000, 2500, 3000], desc: 'Prix selon la portion' },
    { id: 'croupion', name: 'Croupion', options: [1500, 2000, 2500, 3000], desc: 'Prix selon la portion' },
    { id: 'poulet_entier', name: 'Poulet Entier', price: 6000 },
    { id: 'demi_poulet', name: 'Demi Poulet', price: 3500 },
    { id: 'quart_poulet', name: 'Quart de Poulet', price: 2000 },
  ]},
  { id: 'poissons', title: 'Trésors de nos eaux', icon: 'fa-fish', items: [
    { id: 'silvi', name: 'Silvi', options: [1500, 2000, 2500, 3000], desc: 'Prix selon la taille' },
    { id: 'sol', name: 'Sol', options: [2000, 2500, 3000, 3500, 4000, 5000, 6000], desc: 'Prix selon la taille' },
    { id: 'bar', name: 'Bar', options: [2500, 3000, 3500, 4000, 5000, 6000], desc: 'Prix selon la taille' },
    { id: 'carpe', name: 'Carpe', options: [2000, 2500, 3000, 3500, 4000], desc: 'Prix selon la taille' },
    { id: 'yovovi', name: 'Yovovi', price: 500, desc: 'Fretins' },
    { id: 'akpavi', name: 'Akpavi', price: 500 },
    { id: 'tcheke', name: 'Tchèkè', price: 500, desc: 'Fretins' },
    { id: 'crevette', name: 'Crevette', price: 500 },
    { id: 'adgodoue', name: 'Adgodoué', price: 1000 },
  ]},
  { id: 'accompagnements', title: 'Accompagnements', icon: 'fa-bowl-rice', items: [
    { id: 'pate_rouge', name: 'Portion de Pâte Rouge', price: 500 },
    { id: 'comes', name: 'Comes', price: 100 },
    { id: 'akassa', name: 'Akassa', price: 100 },
    { id: 'piron', name: 'Piron', price: 100, desc: 'À partir de 3 boules' },
    { id: 'gari', name: 'Gari', price: 500 },
    { id: 'sardine', name: 'Sardine', price: 500 },
    { id: 'oeuf', name: 'Œuf', price: 500 },
  ]},
];
