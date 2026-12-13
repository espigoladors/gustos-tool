/**
 * Static data for Spanish administrative divisions.
 * Used to auto-fill autonomous community and province from postal code prefix.
 */

export const AUTONOMOUS_COMMUNITIES: string[] = [
  "Andalucía",
  "Aragón",
  "Asturias (Principado de)",
  "Canarias",
  "Cantabria",
  "Castilla-La Mancha",
  "Castilla y León",
  "Cataluña",
  "Ceuta",
  "Comunitat Valenciana",
  "Extremadura",
  "Galicia",
  "Islas Baleares",
  "La Rioja",
  "Comunidad de Madrid",
  "Melilla",
  "Navarra (Comunidad Foral de)",
  "País Vasco",
  "Región de Murcia",
];

export const PROVINCES_BY_COMMUNITY: Record<string, string[]> = {
  "Andalucía": ["Almería", "Cádiz", "Córdoba", "Granada", "Huelva", "Jaén", "Málaga", "Sevilla"],
  "Aragón": ["Huesca", "Teruel", "Zaragoza"],
  "Asturias (Principado de)": ["Asturias"],
  "Canarias": ["Las Palmas", "Santa Cruz de Tenerife"],
  "Cantabria": ["Cantabria"],
  "Castilla-La Mancha": ["Albacete", "Ciudad Real", "Cuenca", "Guadalajara", "Toledo"],
  "Castilla y León": ["Ávila", "Burgos", "León", "Palencia", "Salamanca", "Segovia", "Soria", "Valladolid", "Zamora"],
  "Cataluña": ["Barcelona", "Girona", "Lleida", "Tarragona"],
  "Ceuta": ["Ceuta"],
  "Comunitat Valenciana": ["Alicante", "Castellón", "Valencia"],
  "Extremadura": ["Badajoz", "Cáceres"],
  "Galicia": ["A Coruña", "Lugo", "Ourense", "Pontevedra"],
  "Islas Baleares": ["Islas Baleares"],
  "La Rioja": ["La Rioja"],
  "Comunidad de Madrid": ["Madrid"],
  "Melilla": ["Melilla"],
  "Navarra (Comunidad Foral de)": ["Navarra"],
  "País Vasco": ["Álava", "Bizkaia", "Gipuzkoa"],
  "Región de Murcia": ["Murcia"],
};

/** Mapping from first 2 digits of Spanish postal code to province + autonomous community */
export const LOCATION_BY_POSTAL_PREFIX: Record<string, { province: string; community: string }> = {
  "01": { province: "Álava", community: "País Vasco" },
  "02": { province: "Albacete", community: "Castilla-La Mancha" },
  "03": { province: "Alicante", community: "Comunitat Valenciana" },
  "04": { province: "Almería", community: "Andalucía" },
  "05": { province: "Ávila", community: "Castilla y León" },
  "06": { province: "Badajoz", community: "Extremadura" },
  "07": { province: "Islas Baleares", community: "Islas Baleares" },
  "08": { province: "Barcelona", community: "Cataluña" },
  "09": { province: "Burgos", community: "Castilla y León" },
  "10": { province: "Cáceres", community: "Extremadura" },
  "11": { province: "Cádiz", community: "Andalucía" },
  "12": { province: "Castellón", community: "Comunitat Valenciana" },
  "13": { province: "Ciudad Real", community: "Castilla-La Mancha" },
  "14": { province: "Córdoba", community: "Andalucía" },
  "15": { province: "A Coruña", community: "Galicia" },
  "16": { province: "Cuenca", community: "Castilla-La Mancha" },
  "17": { province: "Girona", community: "Cataluña" },
  "18": { province: "Granada", community: "Andalucía" },
  "19": { province: "Guadalajara", community: "Castilla-La Mancha" },
  "20": { province: "Gipuzkoa", community: "País Vasco" },
  "21": { province: "Huelva", community: "Andalucía" },
  "22": { province: "Huesca", community: "Aragón" },
  "23": { province: "Jaén", community: "Andalucía" },
  "24": { province: "León", community: "Castilla y León" },
  "25": { province: "Lleida", community: "Cataluña" },
  "26": { province: "La Rioja", community: "La Rioja" },
  "27": { province: "Lugo", community: "Galicia" },
  "28": { province: "Madrid", community: "Comunidad de Madrid" },
  "29": { province: "Málaga", community: "Andalucía" },
  "30": { province: "Murcia", community: "Región de Murcia" },
  "31": { province: "Navarra", community: "Navarra (Comunidad Foral de)" },
  "32": { province: "Ourense", community: "Galicia" },
  "33": { province: "Asturias", community: "Asturias (Principado de)" },
  "34": { province: "Palencia", community: "Castilla y León" },
  "35": { province: "Las Palmas", community: "Canarias" },
  "36": { province: "Pontevedra", community: "Galicia" },
  "37": { province: "Salamanca", community: "Castilla y León" },
  "38": { province: "Santa Cruz de Tenerife", community: "Canarias" },
  "39": { province: "Cantabria", community: "Cantabria" },
  "40": { province: "Segovia", community: "Castilla y León" },
  "41": { province: "Sevilla", community: "Andalucía" },
  "42": { province: "Soria", community: "Castilla y León" },
  "43": { province: "Tarragona", community: "Cataluña" },
  "44": { province: "Teruel", community: "Aragón" },
  "45": { province: "Toledo", community: "Castilla-La Mancha" },
  "46": { province: "Valencia", community: "Comunitat Valenciana" },
  "47": { province: "Valladolid", community: "Castilla y León" },
  "48": { province: "Bizkaia", community: "País Vasco" },
  "49": { province: "Zamora", community: "Castilla y León" },
  "50": { province: "Zaragoza", community: "Aragón" },
  "51": { province: "Ceuta", community: "Ceuta" },
  "52": { province: "Melilla", community: "Melilla" },
};

/**
 * Returns province and autonomous community for a given Spanish postal code.
 * Based purely on the first 2 digits (synchronous, no network call needed).
 */
export function getLocationByPostalCode(
  postalCode: string
): { province: string; community: string } | null {
  if (postalCode.length < 2) return null;
  const prefix = postalCode.slice(0, 2);
  return LOCATION_BY_POSTAL_PREFIX[prefix] ?? null;
}
