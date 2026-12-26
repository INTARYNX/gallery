// Nom de la serie.
//
// Les pieces sont publiees sous le meme nom, suivi de la date :
// #aperture20261211. C'est le meme nom que dans l'exemple donne, et rien
// d'autre dans le post.

export const SERIES_NAME = 'Aperture';

// Etiquette : le nom sans accent ni espace, suivi de la date.
// #aperture20261211
export function dayTag(name, date) {
  const ascii = String(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return ascii + year + month + day;
}
