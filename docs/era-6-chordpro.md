# Erä 6: ChordPro-tuonti ja -vienti

Määrittely koodausta varten. Järjestys ja perustelu: `SUUNNITELMA.md`, erä 6.
Arkkitehtuurin säännöt: `CLAUDE.md`. Tämä tiedosto kertoo **mitä** tehdään ja
**mihin raja vedetään**; toteutuksen yksityiskohdat ratkaistaan koodissa.

## Miksi

Muusikon laulut ovat jo jossain: OnSongissa, SongbookProssa, Songbook
Buddyssa, Songcraftissa tai tekstitiedostoina. Kaikki nämä lukevat ja
kirjoittavat ChordProta. Ilman tuontia betatestaaja ei siirrä kirjastoaan, ja
ilman vientiä hän ei uskalla aloittaa, koska data jäisi lukkoon.

ChordPro on **vaihtomuoto, ei varmuuskopio.** JSON-varmuuskopio pysyy ainoana
häviöttömänä muotona; merkinnät, nauhoitteet ja setit eivät mahdu ChordProhon.

## Muoto lyhyesti

Tekstitiedosto (`.cho` suositeltu; myös `.chordpro`, `.chopro`, `.crd`, `.pro`).
Soinnut hakasulkeissa tavun edessä, direktiivit aaltosulkeissa omalla
rivillään, `#`-alkuinen rivi on kommentti.

```
{title: Joki}
{artist: Jani}
{key: Am}
{time: 4/4}
{tempo: 92}

{start_of_verse: label="Säkeistö 1"}
[Am]Virta vie ja [F]ranta jää
[C]minä seison [G]paikalla[Am]ni
{end_of_verse}

{start_of_chorus}
[F]Anna mennä, [G]anna [Am]mennä
{end_of_chorus}

{chorus}
```

Viite: <https://www.chordpro.org/chordpro/chordpro-directives/>. Kun
määrittely ja tämä tiedosto ovat ristiriidassa, tarkista määrittely ja kirjaa
ratkaisu tänne.

## Rajaus

Mukana:

- tuonti tiedostosta ja liitetystä tekstistä, yksi tai monta laulua
  tiedostossa (`{new_song}` / `{ns}`)
- OnSong-tiedostojen yleisimmät erot (alla)
- vienti: yksi laulu, setti ja koko kirjasto
- H/B-merkintätavan tunnistus tuonnissa ja valinta viennissä
- melodiarivien vienti ABC-osiona ja tuonti ABC-osiosta

Ei mukana:

- sointuotteiden piirtäminen (`{define}`, `{chord}`): luetaan ohi ja
  raportoidaan
- kirjasimet, värit, sivutus, sarakkeet: luetaan ohi hiljaa
- ehdolliset direktiivit (`{title-guitar: …}`): luetaan kuten ilman päätettä
- saksalaiset sävelnimet päätteillä (`Cis`, `Es`): jäävät soinnuksi
  sellaisinaan, eivätkä transponoidu; raportoidaan
- pilvihakemiston selaus (tiedosto valitaan järjestelmän valitsimella)

## Tietomallin muutos

Yksi uusi **valinnainen kenttä tunnetussa lajissa**, joten `BUNDLE_VERSION`
ei nouse (sama perustelu kuin `tags`, `repeats`, `melody`):

```ts
interface Song {
  /**
   * ChordPron metatiedot, joille Enchordedilla ei vielä ole omaa kenttää:
   * artist, composer, lyricist, copyright, album, year, tempo, duration,
   * capo… Säilytetään sellaisinaan, jotta tuonti → vienti ei hävitä mitään,
   * ja jotta myöhemmät erät (tempo ja kesto erässä 7, tekijätiedot) voivat
   * siirtää ne omiin kenttiinsä ilman uutta tuontia.
   */
  meta?: Record<string, string>;
}
```

Avaimet tallennetaan pienellä ja pitkässä muodossa (`t` → `title` ei kuulu
tänne, koska `title` on oma kenttänsä). Sama avain monesti → arvot rivinvaihdolla
yhdistettyinä. Näkyvyys käyttöliittymässä: artisti laulun nimen alla editorissa
ja listassa, muut vain laulun asetuksissa luettavina. Jos tämä tuntuu liian
isolta tähän erään, artisti riittää näkyviin; loput säilyvät joka tapauksessa.

## Muunnokset

Moduulit puhtaina funktioina, yksikkötestattuina, selain-API:t erillään:

- `lib/chordpro/parse.ts` – teksti → välimuoto (laulut, direktiivit, rivit
  hakasulkeineen). Ei tiedä mitään Enchordedin tietomallista.
- `lib/chordpro/toSong.ts` – välimuoto → `Song` + raportti siitä mikä ohitettiin.
- `lib/chordpro/fromSong.ts` – `Song` → teksti + raportti siitä mikä jäi pois.
- Merkintätapa (H/B) yhdessä paikassa, `chords.ts`:n rinnalla tai sisällä.

### Tuonti: rivit

| ChordPro | Enchorded |
| --- | --- |
| `[Am]Virta [F]vie` | `text: 'Virta vie'`, ankkurit sarakkeisiin, jotka hakasulkeet poistettuna jäävät (Am → 0, F → 6) |
| Sointu keskellä sanaa `ka[Am]ppale` | ankkuri sanan sisään (pos 2) – juuri tämä on Enchordedin vahvuus, ei pyöristetä sanan alkuun |
| Sointu rivin lopussa `paikalla[Am]` | `pos = text.length` |
| Pelkkiä sointuja `[Am]   [F]   [C]` | sanaton rivi: `text: ''`, ankkurit välilyöntien sarakkeisiin; tekstin loppuvälit karsitaan, ankkurien sarakkeet säilyvät (sallittu `chordSpan`in rajaan asti) |
| Tyhjä rivi | tyhjä rivi (erotin), kuten tekstituonnissa: ei alkuun eikä osio-otsikon eteen |
| Tahtiviivoilla kirjoitettu rivi `\| Am \| F \|` | sointurivi samalla säännöllä kuin tekstituonnissa (`barRowText`) – sama rivi ei saa tulkittua kahdessa paikassa eri tavalla |
| Merkintä `[*N.C.]` tai `[*hiljaa]` | ankkuri, jonka symboli **ei transponoidu** (tarkista `transposeChord`in käytös: `parseChord` hyväksyy esim. `Ab hiljaa` soinnuksi) |
| `♯` ja `♭` soinnuissa | normalisoidaan `#` ja `b`, koska `PITCH_CLASS` tuntee vain ne |

Hakasulkeissa oleva on **aina** sointu, toisin kuin tekstituonnissa: tiukkaa
`isChordToken`ia ei käytetä tässä, koska kirjoittaja on jo merkinnyt soinnun.

### Tuonti: osiot

| ChordPro | Enchorded |
| --- | --- |
| `{start_of_verse}` / `{sov}` | `section: { kind: 'verse' }` ensimmäiselle riville |
| `{start_of_chorus}` / `{soc}` | `chorus` |
| `{start_of_bridge}` / `{sob}` | `bridge` |
| `{start_of_X}` muu tuntematon X (esim. `intro`, `solo`) | X luetaan `sectionFromHeading`in sanastolla; tuntematon → `verse` + `label: X` |
| Nimiö `{start_of_verse: Säkeistö 2}` tai `label="…"` | `sectionFromHeading(nimiö)`: tunnettu sana → laji ilman nimiötä (numerointi toimii), muuten laji + `label` |
| `{end_of_*}` | ei omaa merkintää; osio jatkuu seuraavaan merkintään kuten nyt |
| Osion ulkopuoliset rivit | ilman osiomerkintää |
| `{chorus}` (kertosäkeen toisto) | kopio viimeisimmästä kertosäkeestä uusin tunnuksin, kuten «Osion kopiointi»; ilman edeltävää kertosäettä → tyhjä kertosäe-otsikko ja raportti |
| `{start_of_tab}` … | rivit sanoitusriveinä ilman sointuja, osio `solo` + `label: 'Tab'`; lehti on tasalevyinen, joten tabi pysyy luettavana |
| `{start_of_grid}` … | jokainen rivi sointuriviksi: marginaaliteksti pois, `.` tyhjä solu, `~` yhdistää soinnut samaan tahtiin, `%` säilyy; voltat (`\|1`, `:\|2`) raportoidaan ja luetaan tavallisiksi viivoiksi |
| `{start_of_abc}` … | melodiariviksi abcjs:n jäsentimellä (laiska lataus kuten piirrossa). Jos jäsennys epäonnistuu tai melodiassa on mitä tietomalli ei kata: ABC-rivit **tekstiriveinä**, osio `label: 'ABC'`, ja raportti – mikään ei katoa |
| `{start_of_ly}`, `{start_of_svg}`, `{start_of_textblock}` | tekstiriveinä + raportti |

### Tuonti: metatiedot ja muut direktiivit

| ChordPro | Enchorded |
| --- | --- |
| `title` / `t` | `Song.title` |
| `subtitle` / `st` | `meta.subtitle` (OnSongissa usein artisti) |
| `key` | `Song.songKey` |
| `time` | `Song.meter` |
| `tag` | `Song.tags` (`dedupeTags`) |
| `transpose: n` | soinnut siirretään n puolisävelaskelta ja `Song.transpose = n`: laulu näkyy kuten lähdesovelluksessa, ja ↺ palauttaa kirjoitettuun sävellajiin |
| `artist`, `composer`, `lyricist`, `copyright`, `album`, `year`, `tempo`, `duration`, `capo`, `sorttitle`, `sortartist`, `meta: nimi arvo` | `Song.meta` |
| `comment` / `c`, `comment_italic` / `ci`, `comment_box` / `cb`, `highlight` | tekstirivi ilman sointuja. Huom: Enchordedissa ei ole huomautusriviä; rivilaji olisi oma eränsä |
| `define`, `chord` | ohitetaan, raportoidaan («sointuotteita ei tuotu») |
| `x_…` | ohitetaan hiljaa (määrittelyn mukaan sovellusten omat laajennukset) |
| Kirjasin-, koko-, väri-, sivutus- ja sarakedirektiivit, `image` | ohitetaan hiljaa |
| Tuntematon direktiivi | ohitetaan, raportoidaan nimeltä |
| `#`-rivi | ohitetaan |

### Tuonti: OnSong-tiedostot

OnSong hyväksyy ChordPro-direktiivit, mutta sen omassa muodossa:

- **Ensimmäinen rivi on nimi ja toinen artisti**, jos tiedostossa ei ole
  `{title}`-direktiiviä ja rivit eivät ole sointuja eivätkä metatietoja.
- **Metatiedot alussa muodossa `Avain: arvo`** (`Key: G`, `Tempo: 120`,
  `Time: 3/4`, `Capo: 2`) ennen ensimmäistä tyhjää riviä.
- **Osio-otsikko on oma rivinsä kaksoispisteellä**: `Verse 1:`, `Chorus:`.
  Luetaan `sectionFromHeading`illa (se karsii jo numeron ja kaksoispisteen).
- Soinnut joko hakasulkeissa tai sanojen yllä; jälkimmäinen kulkee nykyisen
  tekstituonnin kautta.

Tarkista nämä OnSongin esimerkkitiedostosta ennen toteutusta
(<https://onsongapp.com/docs/features/formats/onsong/>); yllä oleva on
yleisin muoto, ei täydellinen määrittely.

### Tunnistus: ChordPro, OnSong vai tavallinen teksti

Yksi tuontipolku, joka valitsee jäsentimen sisällön perusteella:

1. Rivi, joka on kokonaan `{…}`, tai vähintään kaksi hakasulkusointua
   sanojen keskellä → ChordPro.
2. Muuten OnSong-otsikot (`Key:` alussa, `Verse 1:`) ja hakasulkusoinnut →
   OnSong.
3. Muuten nykyinen tekstituonti (sointurivit sanojen yllä).

Tunnistus näkyy esikatselussa ja sen voi vaihtaa käsin, samaan tapaan kuin
rivin tyypin voi nyt vaihtaa.

## H ja B

**Tämä on erän vaarallisin kohta.** Sovelluksessa `B` on syötteenä aina
h-sävel (`CLAUDE.md`). Saksalaisessa merkinnässä `B` on kuitenkin b-sävel, ja
ChordPron määrittely tuntee molemmat: *german* (H = h, B = b) ja
*scandinavian* (H = h, Bb = b). Suomalaisen käyttäjän tiedostossa `B` voi siis
tarkoittaa b:tä, ja suora tuonti siirtäisi jokaisen B-soinnun puolisävelaskeleen
väärään korkeuteen ilman että kukaan huomaa ennen keikkaa.

Tuonti:

- Tiedostossa on `H`-sointuja **ja** pelkkiä `B`-sointuja (ei `Bb`) →
  **saksalainen**: `B` → `Bb`, `H` → `H`. Myös bassosävel (`F/B`).
- Tiedostossa on `H`-sointuja, ei pelkkää `B`:tä → **skandinaavinen**:
  sellaisenaan, vastaa sovelluksen omaa sääntöä.
- Ei `H`:ta lainkaan → **kansainvälinen**: sellaisenaan.
- Esikatselussa näkyy tunnistettu merkintätapa ja sen voi vaihtaa; vaihto
  näyttää heti miltä soinnut näyttävät. Pelkkää `B`:tä ilman `H`:ta ei voi
  tunnistaa, joten valinta on käyttäjän ainoa tapa korjata se.
- Päätös tehdään **tiedostokohtaisesti**, ei laulukohtaisesti: saman
  tiedoston lauluissa on sama merkintä.

Vienti:

- Valinta viennissä: **kansainvälinen** (`B`, `Bb`; oletus, koska useimmat
  sovellukset ymmärtävät vain sen) tai **pohjoismainen** (`H`, `Bb`; vastaa
  ChordPron *scandinavian*-järjestelmää). Oletus seuraa
  merkintätapa-asetusta.
- Pohjoismaisessa viennissä ei kirjoiteta koskaan pelkkää `B`:tä – sama
  periaate kuin transponoinnissa nyt, joten lappu on luettava molemmissa
  perinteissä.
- Muunnos vaihtaa vain kirjaimen sävelluokalle 11; etumerkkejä (`#`/`b`) ei
  kirjoiteta uudelleen. `respellChord` ei sovi tähän sellaisenaan, koska se
  valitsee myös etumerkit.

Sama tunnistus kannattaa myöhemmin kytkeä nykyiseen tekstituontiin, jolla on
sama aukko. Ei tässä erässä, mutta kirjataan velaksi.

## Vienti

### Mitä kirjoitetaan

```
{title: …}
{artist: …}            ← meta-kentästä, jos on
{key: …}
{time: …}
{tag: …}               ← yksi rivi per tagi
{…: …}                 ← muut meta-avaimet sellaisinaan

{start_of_verse: label="Säkeistö 1"}
…
{end_of_verse}
```

| Enchorded | ChordPro |
| --- | --- |
| Sanoitusrivi ja ankkurit | hakasulkeet ankkurien kohdalle; samaan kohtaan useampi ankkuri → peräkkäin |
| Ankkuri tekstin jälkeen (pos > text.length) | teksti täytetään välilyönneillä ankkurin sarakkeeseen |
| Sanaton rivi soinnuin | `[Am]   [F]   [C]`, välilyönnein sarakkeisiin |
| Tyhjä rivi | tyhjä rivi |
| Osio verse / chorus / bridge | `start_of_verse` / `start_of_chorus` / `start_of_bridge`, suljetaan ennen seuraavaa osiota ja laulun lopussa |
| Osio intro / prechorus / solo / outro | `{start_of_verse: label="Intro"}` jne. Laji palaa tuonnissa nimiön kautta (`sectionFromHeading`); ei käytetä `start_of_intro`a, koska kaikki sovellukset eivät tunne sitä |
| Osion nimiö | `label="…"` aina, myös automaattinen numerointi («Säkeistö 2»), koska vastaanottava sovellus ei numeroi. Nimiö käyttöliittymän kielellä |
| Sointurivi (`bars`, `meters`, `repeats`) | **tavallisena rivinä** `barLineText`in muodossa (`\| Am \| F \|`, `\|: … :\|x4`, `3/4`). Ei `grid`-ympäristöä: monet sovellukset eivät piirrä sitä, mutta tahtiviivarivi näkyy kaikissa luettavana ja palaa tuonnissa sointuriviksi |
| Melodiarivi | `{start_of_abc}` + `melodyToAbc`in tulos + `{end_of_abc}` |
| Transponoitu laulu | soinnut sellaisinaan (nykyinen sävellaji). `Song.transpose` ei siirry |

### Mikä jää pois, ja se kerrotaan

Kynämerkinnät, tekstikentät, nauhoitteet, laulun transponointisiirtymä,
tunnukset ja aikaleimat. Jos laulussa on merkintöjä tai nauhoitteita, vienti
näyttää ennen jakamista yhden rivin: «Merkinnät ja nauhoitteet eivät siirry
ChordPro-tiedostoon. PDF säilyttää merkinnät, varmuuskopio kaiken.» Ei
vahvistuslakanaa joka kerta – rivi viennin painikkeen alla riittää.

### Tiedosto

- UTF-8 ilman BOMia, rivinvaihto `\n`, pääte `.cho`.
- Nimi laulun nimestä; sama ääkkösten käsittely kuin PDF:ssä (`asciiNimi`),
  koska Chromium hylkäsi ne latauksessa.
- Setti ja kirjasto **yhtenä tiedostona**, laulut `{new_song}`-direktiivillä
  erotettuina, setin järjestyksessä. Ei zip-pakettia: se toisi riippuvuuden,
  ja useimmat sovellukset lukevat monen laulun ChordPro-tiedoston.
- Jako `shareBlob`illa, varana `downloadBlob`, kuten PDF:ssä.

### Mistä vienti löytyy

- Laulun editori: «Vie ChordPro» «Vie PDF»:n viereen.
- Setti: setin valikkoon «Vie setti (ChordPro)».
- Kirjasto: asetusten Kirjasto-osioon, varmuuskopion alle, selvästi eri
  asiana kuin varmuuskopio.

## Tuonnin käyttöliittymä

Nykyinen tuontilakana laajenee, ei uutta lakanaa:

- Tiedostovalitsin **ei rajaa tyyppiä** (`accept`) – sama syy kuin
  palautuksessa: iPhonen valitsin harmaannuttaa tuntemattoman päätteen, ja
  `.cho` on iOS:lle tuntematon. Sisältö tarkistetaan itse.
- Esikatselu monen laulun tiedostolle: lista lauluista (nimi, sävellaji,
  rivien ja sointujen määrä), jokaisen voi jättää pois. Yhden laulun
  tiedostolle nykyinen rivikohtainen esikatselu.
- Tunnistettu muoto ja merkintätapa näkyvät, ja ne voi vaihtaa.
- Raportti siitä mitä ohitettiin, ryhmiteltynä («3 sointuotetta», «1
  tuntematon direktiivi: {x_foo}»). Raportti on tiivis; käyttäjän pitää nähdä
  yhdellä silmäyksellä, katosiko jotain olennaista.
- Tuonti luo uudet laulut. Samanniminen laulu ei yhdisty eikä korvaudu,
  vaan syntyy uutena (tuontikopio on eri asia kuin varmuuskopio). Tulos
  kertoo montako tuotiin.
- Liitetty ChordPro-teksti avoimeen lauluun: samat rivisäännöt, metatietoja
  ei koske.
- Kaikki uudet tekstit `t()`:n kautta molempiin kielitauluihin.

## Kiertotesti: mitä on säilyttävä

Enchorded → ChordPro → Enchorded ei saa muuttaa:

- nimeä, sävellajia, tahtilajia, tageja, `meta`a
- rivien tekstiä, rivien määrää ja tyhjien rivien paikkoja
- jokaisen ankkurin symbolia ja paikkaa (`pos`)
- osioiden lajia ja nimiötä (automaattinen numerointi saa palata ilman nimiötä)
- sointurivien tahteja, tahtilajeja ja kertausmerkkejä
- melodioiden säveliä, kestoja, kohotahtia, kertausmerkkejä ja sointuja (jos
  ABC-tuonti onnistuu; muuten raportti, ei hiljaista muutosta)

Saa muuttua: tunnukset, aikaleimat, `transpose`-siirtymä (soinnut ovat
nykyisessä sävellajissa), merkinnät ja nauhoitteet (eivät siirry).

## Testit

Yksikkötestit (`lib/chordpro/*.test.ts`), oikeista tiedostoista tehdyt
näytteet `lib/chordpro/naytteet/`-kansioon:

1. Perustapaus: osiot, metatiedot, soinnut rivin alussa, keskellä ja lopussa.
2. Lyhyet direktiivit (`{t:}`, `{soc}`, `{c:}`), välilyönnit ja kirjainkoko.
3. Sointu keskellä sanaa säilyttää sarakkeensa.
4. Pelkkien sointujen rivi ja sointu tekstin jälkeen.
5. `{chorus}` kopioi edellisen kertosäkeen; ilman edeltävää ei kaadu.
6. Saksalainen tiedosto (`H` + `B`): `B` → `Bb`, myös bassossa.
7. Skandinaavinen tiedosto (`H` + `Bb`): ei muutosta.
8. `♯`/`♭` normalisoituvat; `[*N.C.]` ei transponoidu.
9. CRLF, BOM, sarkaimet, tyhjä tiedosto, pelkkiä direktiivejä.
10. Monta laulua `{new_song}`illa; lauluja ei sekoiteta toisiinsa.
11. Tuntemattomat ja `x_`-direktiivit raportoidaan oikein.
12. Grid-ympäristö sointuriveiksi.
13. Tab-ympäristö tekstiriveiksi.
14. ABC-ympäristö melodiaksi; rikkinäinen ABC tekstiriveiksi.
15. OnSong-näyte: nimi ja artisti kahdelta ensimmäiseltä riviltä,
    `Key:`-metatiedot, `Verse 1:`-otsikot.
16. Kiertotesti: jokainen yksikkötestien laulu sekä joukko satunnaisia
    lauluja viedään ja tuodaan; yllä luetellut ominaisuudet ovat samat.
17. Vienti: kultainen tiedosto tunnetusta laulusta; sanaton rivi, sointu
    tekstin jälkeen, sointurivi kertauksineen, melodia.
18. Pohjoismainen vienti ei kirjoita pelkkää `B`:tä.
19. 500 laulun tiedosto jäsentyy alle sekunnissa (ei regex-katastrofia).
20. Jokaisen osiolajin oletusnimi molemmilla kielillä (`section.*` i18n:ssä)
    palaa nimiöstä samaksi lajiksi ilman nimiötä. Tällä hetkellä kaikki
    ovat `SECTION_WORDS`issä; testi pitää ne siellä, kun nimiä muutetaan.

Selaintestit (`e2e/chordpro.spec.ts`):

- `.cho`-tiedosto tiedostovalitsimesta → laulu kirjastossa, soinnut oikeissa
  sarakkeissa **mitattuna** (`laatu.spec.ts`:n tapaan), ei vain tekstinä.
- Monen laulun tiedosto: esikatselussa yhden laulun poisjättö toimii.
- Merkintätavan vaihto esikatselussa näkyy soinnuissa ennen tuontia.
- Vienti: ladatun tiedoston sisältö vastaa laulua; merkintöjen huomautus
  näkyy kun laulussa on merkintöjä.
- Kuvakaappaukset puhelimen koolla tuontilakanasta ja raportista.

Työtavan mukaisesti jokainen uusi testi sabotoidaan kerran: esim. poista
`B` → `Bb`-muunnos ja varmista että testi 6 kaatuu.

## Valmis, kun

- [ ] Kaikki yllä olevat testit vihreinä haarassa, WebKit mukaan lukien
- [ ] Oikea OnSong-vienti (tai SongbookPron vienti) tuotu onnistuneesti
      puhelimella, ja yksi Enchordedista viety laulu avattu toisessa
      sovelluksessa
- [ ] Suomalaisella H-merkinnällä kirjoitettu laulu tuotu ilman että yksikään
      sointu muuttui
- [ ] `SUUNNITELMA.md`: erä 6 merkitty tehdyksi, löydetyt rajat kirjattu
- [ ] `CLAUDE.md`: uusi sääntö H/B-tunnistuksesta ja `Song.meta`sta
- [ ] README: ChordPro ominaisuuslistaan

## Avoimet kysymykset koodausta ennen

- Näytetäänkö artisti tässä erässä vai vasta myöhemmin? (Oletus: näytetään.)
- Kopioidaanko `{chorus}` vai tuodaanko pelkkä otsikko? (Oletus: kopio,
  koska se on mitä käyttäjä näki lähdesovelluksessa.)
- Löytyykö oikeita OnSong- ja SongbookPro-vientejä testinäytteiksi?
  Testaajilta pyydetty näyte on arvokkaampi kuin itse kirjoitettu.
