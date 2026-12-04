/**
 * Muutosloki käyttäjälle, uusin ensin.
 *
 * Poikkeus säännöstä «kaikki näkyvä teksti `t()`:n kautta»: merkinnät ovat
 * proosaa joka kirjoitetaan kerran julkaisua kohti eikä koskaan käytetä
 * uudelleen, ja avaimina jokainen julkaisu kasvattaisi molempia kielitauluja
 * kymmenellä kertakäyttöisellä rivillä. Kaksikielisyys pidetään silti yhtä
 * tiukkana: yksikkötesti vaatii jokaiseen merkintään saman määrän rivejä
 * kummallakin kielellä. Otsikot ja painikkeet kulkevat `t()`:n kautta.
 */
export interface Muutos {
  versio: string;
  /** Julkaisupäivä, ISO-muodossa. */
  pvm: string;
  fi: string[];
  en: string[];
}

export const MUUTOKSET: Muutos[] = [
  {
    versio: '0.5.0',
    pvm: '2026-12-02',
    fi: [
      'Sovelluksen osoite on nyt glasscube0987.github.io/enchorded. Selaimessa kirjasto siirtyy itsestään; kotiruudun sovellus asennetaan uudesta osoitteesta, ja kirjasto palautetaan tarvittaessa varmuuskopiosta.',
      'Pilvivarmuuskopiot menevät Dropboxissa kansioon Apps/Enchorded. Kirjaudu Dropboxiin kerran uudelleen; aiemmat kopiot ovat kansiossa Apps/Chordlog.',
      'Versio ja muutosloki näkyvät asetuksissa kohdassa Tietoja.',
      'Testiversiolla on oma osoite ja oma kirjasto, erillään oikeasta sovelluksesta.',
      'Laulun voi monistaa.',
      'Tyhjään kirjastoon voi lisätä esimerkkilaulun, ja kirjasto neuvoo kotiruudulle asentamisessa.',
      'Pilvivarmuuskopion virheilmoitukset näkyvät valitulla kielellä.',
      'Päivityksen jälkeen vanhat tiedostot poistuvat laitteen välimuistista.',
    ],
    en: [
      'The app now lives at glasscube0987.github.io/enchorded. In the browser your library moves over by itself; install the home screen app again from the new address and restore a backup if needed.',
      'Cloud backups go to the Apps/Enchorded folder in Dropbox. Sign in to Dropbox once more; earlier backups are in Apps/Chordlog.',
      'The version and this changelog are in Settings under About.',
      'The test version has its own address and its own library, separate from the real app.',
      'Songs can be duplicated.',
      'An empty library offers an example song and shows how to install the app on the home screen.',
      'Cloud backup errors are shown in the chosen language.',
      'Old files are removed from the device cache after an update.',
    ],
  },
  {
    versio: '0.4.0',
    pvm: '2026-12-01',
    fi: [
      'Melodiat nuotteina ja kitaratabina: syöttö pianokoskettimilla, kohotahti, kertausmerkit ja transponointi laulun mukana.',
      'Melodian nuotteihin voi lisätä sointumerkit.',
      'Settilistan järjestystä muutetaan raahaamalla kahvasta.',
      'PDF-vienti jakovalikkoon, myös kotiruudulle asennetussa sovelluksessa.',
      'Varmuuskopiointi ja palautus omilla riveillään asetuksissa, ja kaikki Dropboxin kopiot näkyvät.',
    ],
    en: [
      'Melodies as staff notation and guitar tab: piano keyboard input, pickup bars, repeat signs and transposing with the song.',
      'Melody notes can carry chord symbols.',
      'Setlists are reordered by dragging the handle.',
      'PDF export to the share sheet, also in the app installed on the home screen.',
      'Backup and restore each have their own row in Settings, and every Dropbox backup is listed.',
    ],
  },
  {
    versio: '0.1–0.3',
    pvm: '2026-11-27',
    fi: [
      'Live-tila keikalle: pitkät rivit taittuvat näytölle, tekstikoko ja sävellaji ovat palkissa, ja lehdelle voi piirtää ja kirjoittaa.',
      'Iltarusko-ulkoasu vaalealla ja tummalla teemalla sekä sovelluksen omat kirjasimet.',
      'Tagit, haku ja järjestys laululistassa, setit välilehtinä.',
      'Varmuuskopiot tiedostoon, Dropboxiin ja Google Driveen; palautus yhdistää eikä ylikirjoita uudempaa työtä.',
    ],
    en: [
      'Live mode for gigs: long lines wrap to the screen, text size and key are in the toolbar, and you can draw and write on the sheet.',
      'The Iltarusko look with light and dark themes and the app’s own fonts.',
      'Tags, search and sorting in the song list, sets as tabs.',
      'Backups to a file, Dropbox and Google Drive; restoring merges and never overwrites newer work.',
    ],
  },
];
