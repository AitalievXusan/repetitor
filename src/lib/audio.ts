/** Имя файла озвучки слова: «die Straße» → die-strasse.mp3 */
export const audioName = (de: string) => de.replace(/\s*\(.*\)$/, '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.mp3';
