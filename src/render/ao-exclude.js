// GTAO tegner scenen én ekstra gang for at få dybde og normaler – og regner hver flade som massiv.
// Gennemsigtige effekter (røg, dækspor) ville så kaste mørke rande på alt bag sig.
// three's GTAOPass skjuler selv punkter og linjer i det trin; her lægger vi vores egne objekter til.

/**
 * Skjuler `objects`, mens `pass` tegner sit dybde/normal-billede. Kan kaldes flere gange.
 * Bygger på GTAOPass' egen liste (`_visibilityCache`), som den selv tømmer og viser igen bagefter.
 */
export function excludeFromAO(pass, objects) {
  let hidden = pass.userData?.aoHidden;
  if (!hidden) {
    hidden = new Set();
    pass.userData = { ...pass.userData, aoHidden: hidden };
    const original = pass._overrideVisibility.bind(pass);
    pass._overrideVisibility = () => {
      original();
      for (const o of hidden) {
        if (!o.visible) continue;          // allerede skjult: skal heller ikke vises igen bagefter
        o.visible = false;
        pass._visibilityCache.push(o);
      }
    };
  }
  for (const o of objects) hidden.add(o);
}
