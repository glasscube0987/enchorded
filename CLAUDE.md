# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Enchorded** (aiemmin Sanoittaja) on mobiilipainotteinen PWA lauluntekijöille: sanoitukset,
merkkipositioon ankkuroidut sointumerkit, lyhyet melodiat nuotteina,
transponointi, nauhoitteet, esitystila ja varmuuskopiot. Vite 8 + React 18 +
TypeScript. Ainoa ajonaikainen riippuvuus Reactin lisäksi on nuottikuvan
piirtävä abcjs (tarkka versio, MIT), ja se ladataan vasta kun laulussa on
melodia.

## Komennot

```bash
npm run dev                 # kehityspalvelin
npm test                    # yksikkötestit (vitest, node-ympäristö)
npm run test:watch          # sama vahtitilassa
npm run test:e2e:chromium   # selaintestit vain Chromiumilla
npm run test:e2e            # chromium + webkit
npm run build               # tsc --noEmit && vite build -> dist/
npm run build:beta          # testiversio -> dist-beta/ (oma kanta ja avaimet)
npm run preview             # tuotantobuildin esikatselu
npm run kuvat               # build ja kuvakaappaukset 393×852 -> kuvat/
```

Yksi yksikkötestitiedosto: `npx vitest run src/lib/annotate.test.ts`
Yksi selaintesti nimellä: `npx playwright test --project=chromium e2e/merkinnat.spec.ts -g "nimen osa"`

`npm run build` ajaa `tsc --noEmit` ensin, joten se on samalla tyyppitarkistus.
Selainbinäärit tarvitaan kerran: `npx playwright install chromium webkit`.
Playwright käynnistää itse tuotantobuildin esikatselupalvelimen, joten
erillistä palvelinta ei käynnistetä käsin.

## Arkkitehtuurin ydin

**Puhdas logiikka `src/lib`:ssä, selain-API:t omissa moduuleissaan.** `db.ts`
(IndexedDB), `recorder.ts` (MediaRecorder), `print.ts` (`window.print`) ja
`sync/` ovat ne kohdat, jotka natiivikuoressa vaihtuvat; muu logiikka ei koske
selain-API:hin lainkaan. Uusi selainkutsu kuuluu omaan moduuliinsa, ei
komponenttiin.

**Sointu ankkuroituu merkkipositioon**, ei pikseleihin (`anchors.ts` siirtää
ankkurit tekstin muuttuessa). `songOps.ts` on ainoa paikka joka muokkaa laulua,
puhtaina funktioina; `App.tsx` kytkee ne peruutuspinoon (`history.ts`).

**H on sama sävel kuin B**, ja se hyväksytään syötteenä aina. `B` sen sijaan
tarkoittaa syötteenä **aina** h-säveltä, vaikka suomalais-saksalaisessa
perinteessä se on b-sävel: merkityksen muuttaminen vaihtaisi jokaisen jo
kirjoitetun B-soinnun korkeutta ilman että käyttäjä huomaisi. Merkintätapa-asetus
(`lib/notation.ts`) ohjaa siksi vain sitä mitä transponointi **kirjoittaa**.

**`SongSheet` on sama komponentti live-tilassa ja tulosteessa.** Editorissa se
on `display: none` ja näkyy vain `@media print`issä. Tästä seuraa sääntö, joka
on jo kerran rikkoutunut julkaisussa asti: **tulosteen on toimittava ilman
ladontaa.** `getComputedStyle(el).fontSize` on käytettävissä myös piilotetulle
elementille, `getBoundingClientRect()` palauttaa nollat.

**Omien merkintöjen koordinaatisto on rivin fonttikoko (em)**, ei pikseli eikä
rivin leveys. Lehti ladotaan uudelleen jokaisesta muokkauksesta,
transponoinnista ja tekstikoon muutoksesta, ja vain em seuraa kirjaimia. Veto
kuuluu riviin mutta saa ulottua sen ulkopuolelle (`overflow: visible`), joten
mikä tahansa merkintöihin kohdistuva osumatesti kuuluu **lehden tasolle** eikä
yhden rivin sisään.

**Rivitys on näyttömuunnos, ei tallennusmuoto.** Live-tilassa näytölle
mahtumaton rivi taittuu sanarajasta (`lib/wrap.ts`) ja sointurivi tahtiviivasta
(`wrapBarLine`). Rivitys on **laitekohtainen** – puhelin taittaa, iPad näyttää
rivin kokonaisena – koska lauluun tallennettu katko olisi katkaissut rivit myös
siellä missä ne mahtuvat. Siksi merkinnät tallennetaan edelleen suhteessa
**taittamattomaan** riviin, ja taitettu näkymä siirtää ne näytettäessä sille
näyttöriville jolle niiden sana päätyi; näytölle piirretty viedään samalla
muunnoksella takaisin. Tallennusmuotoon ei koskettu, eikä mikään vanhene kun
tekstikoko tai näyttö vaihtuu. Kolme asiaa, jotka kukin olivat ensin väärin:

- **Veto siirtyy yhtenä kappaleena**, ei pisteittäin. Sanan ympärille piirretty
  ympyrä ylittää aina vähän sanansa reunat, ja pisteittäin siirrettynä sen kaari
  ilmestyisi viereiselle näyttöriville. Vain pitkä, matala veto joka on
  kahdella taitoksella jaetaan – alleviivaus taittokohdan yli.
- **Taitokset eivät ole yhtä korkeita.** Sointurivi ladotaan vain niille
  taitoksille joiden yllä on sointuja; tyhjä sointurivi jokaisella jatkorivillä
  näytti siltä kuin säe olisi hajonnut pätkiksi. Siirtymä mitataan siksi
  taitoksittain tekstirivistä, ei yhdestä rivikorkeudesta.
- **Taitetun rivin lopun tyhjä tila ei vastaa mitään kohtaa taittamattomalla
  rivillä.** Sinne piirretty asetetaan oman rivinsä loppuun, muuten se hyppäisi
  seuraavan näyttörivin alkuun kun sormi nousee.

Mittaaminen on sallittua vain koska taitettu rivi on aina näytöllä: **tuloste
ei rivity**, ja yhdellä palalla kaikki muunnokset ovat identiteettejä. Tiedossa
oleva raja: usean rivin yli piirretty iso kuvio (laatikko kertosäkeen ympärillä)
ei täsmää toisella laitteella, koska taitettu kertosäe on korkeampi.

**Merkintöjä on kahta lajia** (`Annotation` on erotteleva unioni): veto ja
tekstikenttä. Vedot piirtyvät SVG-kerrokseen, tekstikentät omaan
HTML-kerrokseensa sen alle, ja kerroksista **vain yksi ottaa kosketuksia
kerrallaan** työkalun mukaan – muuten kynällä ei voisi piirtää kentän päälle.
Kentän sijainti ja koko ovat em-yksiköitä suoraan CSS:ssä, joten selain latoo ne
eikä mitään mitata; leveyttä ei talleteta. Pyyhekumi koskee **vain vetoihin**:
kirjoitettua ei voi piirtää takaisin. `kind` puuttuu vanhoista tietueista, ja
sen puuttuminen tarkoittaa vetoa. Kenttä tallentuu kantaan jo syntyessään, ja
jokainen tallennus herättää kannan uudelleenluvun – siksi **kirjoitettava kenttä
on näytön omaisuutta** (`pidaMuokattava`, `useAnnotations(songId, editing)`).
Ilman sitä myöhässä palannut luku korvasi kentän tyhjällä kantaversiolla, ja
«capo 3» tallentui muotoon «apo 3».

**Sanoitusrivin ja sointurivin fonttikoko on yksi ja sama.** Sointujen sijainti
lasketaan `ch`-yksiköllä, joka on elementin oman fontin merkkileveys, joten eri
koot irrottaisivat soinnut kirjaimistaan rivin edetessä. Koko tulee siksi
yhdestä CSS-muuttujasta (`--lyric-size`, `lib/lyricSize.ts`), jonka editori
asettaa `.lyrics`-laatikkoon. Samasta syystä tekstikenttä saa leveytensä samasta
`chordSpan`-laskennasta kuin sointurivi: rivi ja sen soinnut vierittyvät yhtenä,
eikä pitkän rivin loppupäästä puutu tekstiä.

**Sanoituslaatikon sivuvierityksessä otsikot ja asetuspainikkeet pysyvät
paikallaan** (`position: sticky`). Se vaatii kaksi asiaa, jotka kumpikin on jo
kerran puuttunut: osioiden on oltava leveimmän rivin levyisiä (ruudukko, jonka
raidan *vähimmäis*koko on `max-content`), koska tarttuva elementti pysyy vain
oman vanhempansa sisällä; ja tarttumiskohta mitataan laatikon sisältöreunasta,
joten laatikon täytettä ei lasketa siihen mukaan.

**Tasalevyinen fontti kuuluu vain nuottikuvalle** – soinnuille, sävellajille,
tahtilajeille ja kertausmerkeille (`.chip-row.notation`, `.song-key`). Muu
käyttöliittymä on yhdellä fontilla; sama vika on korjattu erikseen sekä tagi-
että rivilakanasta.

**Ulkoasu on suunta «Iltarusko»**, samaa perhettä kuin tekijän sivusto ja
työtila. Värit ovat vain tokeneina `styles.css`:n alussa, ja jokaisella on yksi
merkitys: `--accent` (sinivihreä) on **aina musiikkia** – soinnut, osiot,
pääpainike – ja `--danger` (iltaruskon oranssi) kaikki mikä vaatii huomiota:
nauhoitus, poisto, varoitus, virhe. Kirkkain turkoosi `--accent-strong` on vain
isoissa otsikoissa, koska pienessä koossa se hehkuu ja sumentaa kirjaimet.
Liukuväri esiintyy vain kahtena ohuena viivana (kirjaston yläpalkin
horisontti, live-tilan edistymisviiva): palkin taustana se valui puhelimessa
otsikon taakse. Teemoja on kaksi, ja vaalean arvot ovat tiedostossa
**kahdesti** – mediakyselyssä ja `[data-theme='light']`-valinnassa – jotta
käyttäjän valinta (`lib/theme.ts`) voittaa laitteen asetuksen kumpaankin
suuntaan. Uusi väri lisätään tokeniksi kaikkiin kolmeen lohkoon, ei
literaalina sääntöön.

**Kynän muste on tunniste, ei näyttöväri.** Merkintään tallentuu `COLORS`in
heksa, ja näytöllä väri tulee teemasta (`inkColor` → `--ink-*`): valkoinen
muste katosi vaalealla pohjalla ja paperilla. SVG:n väri annetaan tyylinä eikä
`stroke`-attribuuttina, koska attribuutti ei luotettavasti ratkaise
CSS-muuttujaa.

**Kirjasimet kulkevat sovelluksen mukana** (`src/fonts/`, SIL OFL – lisenssit
mukana, upottaminen myytävään sovellukseen on sallittu). Lehden kirjasin on
osa merkintöjen koordinaatistoa, joten kaksi sääntöä: sen merkin on oltava
**0,6 em** (kuten SF Monolla, jolla nykyiset merkinnät on piirretty), ja lehden
rivikorkeus on **kiinteä 1,2** eikä selaimen `normal`, joka vaihteli
kirjasimen mukana. Kirjasin latautuu vasta käytettäessä, joten rivityksen mitta
otetaan uudelleen kun se latautuu: `observeWidth` seuraa lehden lisäksi sen
merkkimittaria, jonka leveys muuttuu kirjasimen mukana. Lehden oma leveys ei
muutu, eikä selaimen `loadingdone`-tapahtumaan voinut luottaa – WebKitissä
rivitys jäi laskemaan vanhalla merkillä.

**Tarttuva sarake tarvitsee vierityksen täytteen.** Pitkän laulun rivin
kohdistus vieritti sanoituslaatikkoa niin, että kentän alku osui laatikon
reunaan – tarttuvan asetuspainikkeen alle, ja rivin alun soinnut katosivat.
`.lyrics`in `scroll-padding-inline-start` kertoo selaimelle, että sarake on
varattu. Jos rivin alun mitat muuttuvat, laskelma muuttuu mukana.

**Soinnun lisäys näkyy kirjoitettaessa.** Kohdistetun rivin yllä on
kohdistimen kohdalla katkoviivainen lokero (`.chord-slot`), ja laulun soinnut
ovat rivin työkaluissa pikavalintoina, jotka asettavat soinnun suoraan
kohdistimen kohdalle. Kohdistimen sarake kulkee refissä eikä tilassa: kun
pikasointua napautetaan, kohdistus on jo lähtenyt kentältä. Lokero perii
rivin kirjasinkoon kuten soinnut – omalla koolla sen `ch` oli eri kuin rivin
ja se osui väärään sarakkeeseen.

**Lakanat ovat dialogeja** (`components/useDialog.ts`): Esc sulkee vain
päällimmäisen, Tab kiertää lakanan sisällä, ja kohdistus palaa avanneeseen
**painikkeeseen** – ei tekstikenttään, koska iOS avaisi näppäimistön
pyytämättä. Koukku sidotaan lakanan omaan komponenttiin, ei ehdollisesti
näytettävään JSX:ään toisen komponentin sisällä: efekti ajetaan
kiinnitettäessä, ja ehdollisesti näkyvän lakanan ref on silloin tyhjä.
Selaimen `prompt`/`confirm` ei kuulu sovellukseen; nimeäminen ja vahvistus
ovat `NameSheet` ja `ConfirmSheet`, ja vahvistuspainike kertoo mitä tapahtuu.

**Rivin toiminnot asuvat `LineSheet`issä**, eivät kohdistetun rivin
työkalurivissä: sointurivi on painike ilman tekstikenttää, joten se ei voi
saada kohdistusta, eikä keskellä olevaan pelkistä sointuriveistä koostuvaan
osioon päässyt käsiksi mitenkään. Toiminto kulkee **tallennuksen mukana**
(`onSave(settings, action?)`), koska erillinen kutsu laskisi muutoksensa
vanhasta laulusta ja ylikirjoittaisi juuri tallennetut asetukset. Kopion
sisällön tietää yksi funktio (`copyLine`), ja yksittäisen rivin kopio
pudottaa `section`-merkinnän – muuten osion ensimmäisen rivin monistus
katkaisisi osion kahtia.

**Kertausmerkit ovat tahtikohtaisia** (`LyricLine.repeats`, rinnakkainen
taulukko `bars`in ja `meters`in kanssa): tahti voi avata kertauksen, sulkea sen
tai molemmat. Sovellus **ei parita** merkkejä – ne ovat nuottikuvaa, ja juuri
siksi kertaus voi ulottua rivien yli. Jokainen tahteja siirtävä operaatio
(`bars.ts`) pitää taulukon mukana; jaettaessa avaus jää ensimmäiseen osaan ja
sulku siirtyy viimeiseen. Avaava `|:` on tavallista tahtiviivaa leveämpi, joten
sille varataan sarake (`repeatGutter`) samoin kuin johtavalle tahtilajille –
muuten kertaava rivi liukuisi sivuun muista sointuriveistä.

**Live-tilan palkissa on kolme tilaa, ja kussakin näkyy vain se mitä siinä
tarvitaan.** Toistorivi (toisto, nopeus, säädöt, kynä, poistuminen) on se mitä
painetaan kesken soiton. Säätörivi – tekstikoko ja sävellaji – avataan sen
päälle, koska niihin kosketaan kerran laulua kohti. Piirtotilassa toisto- ja
settirivit ovat **piilossa** ja tilalla on yksi «Valmis»: kolme tai neljä
päällekkäistä palkkia vei puhelimen ruudusta viidenneksen. Kaksi seurausta,
jotka kumpikin olivat ensin väärin: «Valmis» päättää kesken olevan kirjoituksen
itse eikä jätä sitä kohdistuksen katoamisen varaan (iOS:ssä painike ei ota
kohdistusta), ja kirjoitettaessa roskakori **korvaa** kumoamisen eikä tule sen
viereen, koska rinnakkain ne kiersivät rivin kahdelle riville juuri näppäimistön
ollessa auki.

**Live-tilassa transponointi on laulun muutos, ei esitysasetus.** Se kulkee
saman `transposeSong`in kautta kuin editorissa ja tallentuu; «missä sävellajissa
laulu on» ei saa olla kahdessa paikassa. Editorista avatun laulun muutos menee
peruutuspinoon. Yksi ero editoriin: etumerkit valitaan **kohdesävellajin mukaan**
(`keyAccidental`), koska live-tilassa ei ole ♭/♯-painikkeita ja oletus kirjoitti
a-mollista nostetun c-mollin soinnuilla G#, D# ja A#. Painikkeilla on omat
nimensä eivätkä editorin: editori on live-tilan alla, ja kaksi samannimistä
painiketta samalla ruudulla on ollut tässä projektissa vika jo kolmesti.

**Näppäimistö ei kutista asetteluikkunaa iOS:llä.** Live-tila on
`position: fixed; inset: 0`, joten ilman erillistä käsittelyä koko näkymä – ja
sen mukana työkalupalkki, jolla tekstikenttä poistetaan – jää näppäimistön
alle. `lib/keyboard.ts` seuraa `visualViewport`ia ja kertoo peitetyn osuuden,
jonka `LiveView` asettaa näkymän alareunaksi. Laskenta on puhdas funktio, joten
se testataan ilman selainta; selaintestissä `visualViewport` väärennetään,
koska oikeaa näppäimistöä ei voi avata työpöytäselaimessa.

**Kantavirhe ei saa hukkua.** Näkymä päivittyy heti ja kanta kirjoitetaan
taustalla, joten epäonnistunut kirjoitus ei näy missään: laulu on ruudulla
mutta ei kannassa. Aiemmin parikymmentä kohtaa kirjasi virheen vain konsoliin,
ja epäonnistunut nauhoite katosi sanomatta. Jokainen taustalla ajettava
kantatoiminto kulkee siksi `guard()`in kautta (`lib/failures.ts`), eikä kaavaa
`.catch((err) => console.error(…))` kirjoiteta enää mihinkään. Ilmoitus
näytetään `App`issa kaiken päällä ja pysyy kunnes se kuitataan. Koko sovellus on
lisäksi virherajan sisällä (`ErrorBoundary`): rikkinäinen tietue kaataa listan
joka avauksella, ja kaatumisnäkymän tärkein painike on **varmuuskopio**, joka
lukee kannan suoraan eikä tarvitse kaatunutta käyttöliittymää.

**Tagit kaventavat, eikä kirjainkoko erota niitä.** Laulun vaihe ei ole yksi
tila-arvo, koska sama laulu voi olla yhtä aikaa «cover» ja «keikkakunto» –
siksi vapaat tagit (`Song.tags`) eikä tilakenttä. Kaksi valittua tagia näyttää
ne laulut joilla on **molemmat**: suodattamisen tarkoitus on löytää vähemmän,
ja laajentava sääntö kasvattaisi listaa. «Cover» ja «cover» ovat sama tagi,
mikä on olennaista nyt kun sama kirjasto elää kahdella laitteella; se mikä on
«sama tagi» määritellään yhdessä paikassa (`lib/tags.ts`, `dedupeTags`), ja
aakkostus tulee samasta `collator`ista kuin laululistan. Laululistan valinta
rajataan niihin tageihin jotka kirjastossa yhä ovat: tuonti voi viedä tagin
listan ollessa auki, ja päälle jäänyt suodatin tyhjentäisi listan ilman yhtään
chippiä jolla sen purkaisi.

**Tuonti yhdistää, ei ylikirjoita.** `importLibrary` kirjoitti aiemmin jokaisen
tietueen kantaan sellaisenaan, jolloin tuleva versio voitti aina — kahdella
laitteella se palautti uudemman työn vanhaan asuunsa. Sääntö asuu nyt yhdessä
paikassa (`sync/merge.ts`): **aikaleimallinen** tietue (laulu, setti) ratkeaa
`updatedAt`illa ja tasapeli jää paikalliseen; **aikaleimaton** (nauhoite,
merkintä) lisätään jos puuttuu eikä koskaan ylikirjoiteta, koska ilman
aikaleimaa ylikirjoitus on ainoa lopputulos joka voi hävittää työtä. Väliin
jätetyt raportoidaan (`ImportResult.skipped`), jotta turvasäännön työ näkyy.
Varmuuskopion nimessä on laite (`sync/device.ts`), jottei kahden laitteen
saman päivän kopio kirjoitu toistensa päälle. Poistot eivät leviä: poistettu
palaa tuonnissa. Se on tiedossa ja turvallinen, ja hautakivet ovat oma työnsä.

**Vienti ja palautus ovat omilla riveillään**, kumpikin tiedostolle ja
pilvelle (asetusten Kirjasto: «Varmuuskopioi» ja «Palauta»). Pilvestä
palauttaminen oli «Pilveen»-painikkeen takana, eikä käyttäjä löytänyt sitä
uudelleenasennuksen jälkeen – ainoana hetkenä jolloin sitä todella tarvitaan.
Palautuslakana listaa kopiot heti avattaessa, mutta kirjautumista se ei
aloita itse, koska se vie pois sovelluksesta. Dropboxin listaus on sivutettu
eikä aikajärjestyksessä, joten jatkosivut luetaan aina (`listaaKansio`).

**Palautuksen tiedostovalitsin ei rajaa tyyppiä.** `accept="application/json"`
teki iPhonen valitsimessa Dropboxissa olevasta kopiosta harmaan, koska
tiedostopalvelu ilmoitti eri tyypin – uudelleenasennetulla laitteella se oli
ainoa tie saada kirjasto takaisin. Tuonti tarkistaa sisällön itse, ja väärä
tiedosto on tavallinen virhe eikä jäsentimen viesti.

**Melodia tallennetaan sävelkorkeuksina, ei ABC-tekstinä**
(`LyricLine.melody`, `lib/melody.ts`). Transponointi on silloin yhteenlasku,
ja kirjoitusasu – etumerkintä, fis vai ges, mollin johtosävel – ratkeaa
piirrettäessä laulun sävellajista, joten se ei voi jäädä sävellajista
jälkeen. ABC tuotetaan vain piirtäjälle, ja yksikkötestit tarkistavat sen
**abcjs:n omalla jäsentimellä** (sävelet takaisin MIDI-numeroina) eivätkä
merkkijonoja vertaamalla. Kertausmerkki kulkee nuotin mukana eikä tahdin
numerona, koska alkuun lisätty nuotti siirtää tahtirajoja.

**abcjs vain `lib/abcRender.ts`:n kautta, laiskasti.** Kirjasto on
sovellusta suurempi (~150 kt pakattuna), joten se on oma tiedostonsa ja
haetaan taustalla vasta kun kirjastossa on melodia (`preloadIfNeeded`) –
lavalla ei välttämättä ole verkkoa. Jos se puuttuu, melodia näkyy
sävelniminä (`melodyText`), ei tyhjänä. Sama piirros käy editoriin,
tulosteeseen ja live-tilaan valmiina SVG:nä, ja se on **em-mitoissa**, jotta
merkintöjen koordinaatisto pätee myös melodiariville. Kaksi asiaa, jotka
olivat ensin väärin:

- **Nuotti tunnistetaan piirtojärjestyksestä, ei tekstikohdasta.** Tabin
  kanssa kirjasto ilmoittaa ABC-kohdat yhden merkin siirtyneinä, ja valinta
  osui nuottien väliin. Tabin numero pariutetaan nuottiinsa saman piirroksen
  kohdalla, koska tauolla ei ole tabissa kuvaa.
- **Napautus aina valitsee, ei vaihda päälle ja pois.** Kosketus tulee
  kirjastolle kahdesti (kosketus ja selaimen hiiritapahtumat), ja vaihto
  kumosi valinnan heti – vain kosketuksella, hiirellä kaikki näytti toimivan.

**Melodian sointu kuuluu nuottiin** (`MelodyNote.chord`), ei kohtaan tai
tahtiin: nuottien lisäys ja poisto eivät irrota sitä, kuten tekstin
ankkuroitu sointu. Se transponoituu samalla `transposeChord`illa kuin muut
soinnut ja on laulun sointujen pikavalinnoissa. Kirjasto piirtää ristin
merkkinä ♯.

**Melodiaa syötetään koskettimella, ei kirjaimilla.** Kirjoittaminen ABC:llä
oli puhelimella kömpelöä, ja korkeuden napauttaminen viivastolta osuisi
millimetrien päässä oleviin viivoihin. Viivasto vain valitsee.

**Settilistan järjestys raahataan kahvasta** (`useRaahaus`,
`lib/dragOrder.ts`). Ele alkaa kahvasta eikä kortista, koska kortilla on jo
vaakaveto (poisto) ja pystyvieritys. Rivit mitataan kerran raahauksen
alussa ja väistävät `transform`illa, joka ei muuta asettelua; muutos
tallennetaan kerran pudotettaessa ja kohde annetaan tunnuksena
(`moveSongBefore`), koska setissä voi olla näkymättömiä tunnuksia.
Näppäimistöllä kahva siirtää askeleen kerrallaan.

**PDF tehdään itse eikä selaimen tulostuksella** (`lib/pdf/`). Asennetussa
iPhone-sovelluksessa `window.print()` ei avautunut lainkaan, eikä
natiivikuoressa sitä ole. «Vie PDF» kloonaa editorin piilotetun lehden ruudun
ulkopuolelle paperin väreihin (`.song-sheet.paperi`), mittaa sen tekstit ja
SVG-polut ja kirjoittaa ne PDF:ksi; tulos menee jakovalikkoon (`shareBlob`),
varana lataus. Kolme sääntöä:

- **Piilotettua lehteä ei mitata**, vaan kloonia joka on ladottu näkyviin.
- **Klooni ladotaan lehden omalla kirjasinkoolla** ja skaalataan sivulle
  kokonaisena, koska merkintöjen vedot on laskettu lehden em-koosta.
- **Vakiokirjasimet** (Courier, Helvetica, WinAnsi): Courierin merkki on 0,6 em
  kuten lehden kirjasimella, joten soinnut pysyvät sarakkeissaan. Latauksen
  tiedostonimestä poistetaan ääkköset (`asciiNimi`), koska Chromium hylkäsi ne.

Kirjoittaja, polkumuunnin ja sivutus ovat puhtaita ja yksikkötestattuja;
selaimen mittaus on vain `songPdf.ts`:ssä.

**Versiot.** `DB_VERSION` (`lib/db.ts`) ja `BUNDLE_VERSION`
(`lib/sync/exportFile.ts`) nousevat erikseen. `importLibrary` hyväksyy myös
vanhemman paketin: käyttäjillä on oikeita varmuuskopioita, eivätkä ne saa
lakata toimimasta — mutta **uudempi paketti torjutaan**, koska siinä voi olla
tietuelaji jota tämä versio ei tunne. Tietomallin muutokset merkitään
erottelevalla kentällä (esim. `Annotation.unit`), jolloin siirtymä on itsestään
rajoittuva.

**Uusi tietuelaji on vanhalle lukijalle vaaraton.** Varmuuskopio kulkee
laitteelta toiselle, ja vastaanottava laite voi olla vielä vanhassa versiossa.
Siksi uusi laji kantaa mukanaan sen verran vanhan mallin kenttiä, ettei vanha
koodi kaadu niitä lukiessaan: tekstimerkinnässä on `points: []` ja `width: 0`,
vaikka se ei käytä kumpaakaan. Ilman niitä vanha piirtokerros lukisi
`undefined.length` ja koko lehti jäisi valkoiseksi.

**i18n.** Kaikki näkyvä teksti kulkee `t()`:n kautta, ja uusi avain lisätään
**molempiin** kielitauluihin (`lib/i18n.ts`). Osiot tallentuvat kielineutraalina
lajina, joten kielen voi vaihtaa laulujen muuttumatta. Kaksi seurausta:

- **Logiikka ei kirjoita lauseita.** `lib/sync` heitti virheensä suomeksi, ja
  ne näkyivät sellaisinaan englanninkieliselle käyttäjälle. Virhe on nyt
  `SyncVirhe(koodi, arvot)` (`lib/sync/virhe.ts`), ja näkymä kääntää sen
  `virheTeksti(err, t)`:llä; yksikkötesti kieltää `new Error(` koko
  hakemistossa.
- **Muutosloki on ainoa poikkeus** (`lib/muutokset.ts`): kerran kirjoitettava
  proosa, jonka rivit ovat merkinnässä kummallakin kielellä eivätkä avaimina.
  Testi vaatii yhtä monta riviä kummallekin kielelle ja että uusin merkintä on
  `package.json`in versio.

**Versio nousee eristä**: erä nostaa minoria, korjausjulkaisu patchia. Vite
kirjoittaa sovellukseen version, commitin ja build-päivän (`lib/versio.ts`),
ja ne näkyvät asetusten Tietoja-osiossa ja palautteessa. Commit otetaan gitistä
eikä `GITHUB_SHA`sta: haaran ajossa tuotannon build tehdään `main`in
tarkistuksesta.

## Kirjoitusasu

Koodin kommentit, testien nimet ja osa tunnisteista ovat **suomeksi**
(`veda`, `pyyhi`, `kesken`, `naytetyt`). Uuden koodin on sulauduttava tähän.
Kommentit kertovat *miksi*, eivät mitä — usein ne kertovat mikä vika johti
ratkaisuun.

## Testauksesta

Selaintestit ajetaan puhelimen koolla (393×852), koska tähän mennessä löytyneet
asetteluvirheet ovat näkyneet vain kapealla näytöllä.

**Tässä kehitysympäristössä on asennettuna vain Chromium.** `npm run test:e2e`
yrittää käynnistää myös WebKitin ja epäonnistuu — käytä
`npm run test:e2e:chromium`. WebKit-kate tulee CI:stä, eikä sitä pidä väittää
ajetuksi paikallisesti. Ympäristön selain on sidottu tiettyyn
Playwright-versioon: jos testit kaatuvat viestiin «Executable doesn't exist»,
projektin `@playwright/test` on jäänyt ympäristön versiosta jälkeen.

**`getByLabel` ei erota kirjainkokoa.** Testi joka tarkistaa kirjoitusasun on
luettava kannasta eikä näkymän nimestä; näkymästä luettuna se päästi
sabotaasin läpi.

**Synteettinen ele pysyy elementissä josta se alkoi.** Sovellus kaappaa
osoittimen, joten rivin reunan yli jatkuva veto kuuluu yhä riville jolta se
alkoi. Testi joka lähettää jokaisen pisteen sille elementille joka kohdassa
sattuu olemaan, piirtää ympyrästä puolikkaan (`e2e/rivitys.spec.ts`, `laheta`).

**Ladontaviat testataan mittaamalla**, ei käytöksestä: `e2e/laatu.spec.ts`
vertaa laatikoiden sijainteja ja fontteja, koska kolme sen vioista ei rikkonut
yhtään toimintoa – näkymä vain ei näyttänyt sitä mitä sen piti.

Piirtokerroksen (`components/Annotations.tsx`) testeissä on toistunut kaksi
sokeaa pistettä, jotka molemmat päästivät läpi julkaistun vian:

1. **Tapahtuman lähettäminen elementille kuplii ylöspäin kerroksen ohi.**
   Oikeassa kosketuksessa selain valitsee päällimmäisen elementin, joten
   kysymys «onko kerros tässä kohdassa» tarkistetaan `elementFromPoint`illa.
2. **Piirto ja pyyhkiminen samalla rivillä ei kata sitä, että veto ulottuu
   rivin ulkopuolelle.** Testin on ylitettävä rivi.

Osoitintapahtumat syntetisoidaan `pointerType`-arvoineen ja **yksi tapahtuma
per kierros**: kesken oleva veto elää Reactin tilassa, joten saman kierroksen
sisällä lähetetty `pointermove` näkisi vielä vanhan arvon.

**Blobia ei voi tallentaa kantaan WebKit-testissä.** Playwrightin WebKit ajaa
IndexedDB:n väliaikaisessa istunnossa ilman levytallennusta, ja WebKit
tallentaa blobin tiedostona, joten kirjoitus katkeaa virheeseen «Error
preparing Blob/File data to be stored in object store». Sama tietue ilman
blobia menee läpi. Nauhoite on ainoa tietue jossa on blobi, joten sen
kantatarkistukset ovat `idea.spec.ts`:ssä ehdon takana;
`kanta-blob.spec.ts` mittaa rajoitteen ja **väittää sen molemmille
moottoreille**, jotta testi kaatuu jos WebKit joskus alkaa ottaa blobin
vastaan. Rajoite on tiedossa vain tästä ympäristöstä — oikealla
iOS-Safarilla sitä ei ole todennettu kumpaankaan suuntaan.

Kuvakaappaukset ovat löytäneet toistuvasti vikoja, joita testit eivät näe
(päällekkäinen väri­hierarkia, ruudun ulkopuolelle valuva painike, kahdelle
riville kiertyvä työkalurivi). Käyttöliittymää muuttaessa otetaan kuvat
puhelimen koolla ja **katsotaan ne**: `npm run kuvat` kylvää kirjaston
(melodia tabeineen, osiot, sointurivi, setti, merkintä) ja kuvaa listan,
editorin, live-tilan ja asetukset (`scripts/kuvat.mjs`; `--kieli=en`,
`--vain=lista,live`). Uutta näkymää varten skriptiin lisätään kuva.

**Testiversiolla on oma tallennus.** Kaikki github.io-osoitteet ovat sama
alkuperä, joten `/enchorded/beta/` jakaisi muuten oikean sovelluksen kannan ja
asetukset. `vite build --mode beta` asettaa kanavan (`lib/nimiavaruus.ts`), ja
beta käyttää kantaa `enchorded-beta` ja avaimia `enchorded-beta.*`. Siksi
**avainta ei kirjoiteta literaalina** vaan `avain('nimi')`, ja uusi avain
lisätään `nimiavaruus.test.ts`:n luetteloon – testi vartioi, että oikean
sovelluksen nimet pysyvät tavulleen ennallaan. Service workerin välimuisti on
samasta syystä kanavan etuliitteellä, ja `activate` poistaa vain oman
kanavansa vanhat välimuistit sekä `/assets/`-tiedostot joita julkaisu ei enää
sisällä (lista kirjoitetaan buildissa `sw.js`:ään); aiemmin se poisti kaikki
muut välimuistit ja olisi pyyhkinyt toisen kanavan.

**Nimi vaihtui (Sanoittaja → Enchorded).** Ensin vain käyttäjälle näkyvä
nimi (marraskuu 2026), sitten joulukuussa myös repo, osoite
(`…github.io/enchorded/`), kanta ja avaimet (`enchorded`, `enchorded.*`).
Sovellus jäi GitHub Pagesiin, joten **alkuperä ei vaihtunut**, vain polku:
laitteella oleva kirjasto oli yhä saatavilla vanhalla nimellä. `lib/muutto.ts`
kopioi sen käynnistyksessä kerran uudelle nimelle – vain tyhjään kantaan, ja
vanhaa ei poisteta, joten siirto ei voi hävittää mitään. iPhonen kotiruudun
sovelluksella on oma tallennuksensa, joten uudesta osoitteesta asennettu
palautetaan varmuuskopiosta. Kolme asiaa ei vaihtunut tarkoituksella:

- **Varmuuskopion tiedostomuodon tunniste `app: 'sanoittaja'`.** Se on
  tiedostomuodon merkki eikä nimi; vaihto saisi vanhemman version torjumaan
  uudet kopiot.
- **Vanhan nimen kopioiden tunnistus pilvessä** (`isBackupFileName`) ja Google
  Driven vanha kansio, jota jatketaan jos uutta ei ole.
- **Siirron vanhat nimet** (`VANHA_KANTA`, `VANHA_ETULIITE`), kunnes yksikään
  laite ei enää aja nimenvaihtoa edeltävää versiota – viimeistään
  natiivikuoren myötä siirto ja ne poistetaan.

Ennen siirron poistoa kannan tai avaimen nimeä ei vaihdeta: vaihto ilman
siirtoa näyttäisi laitteella tyhjän kirjaston.

**Kuvakkeen osoitteissa on versio.** Kuvaketiedostojen nimet eivät muutu,
joten uusi kuvake jäi julkaisun jälkeen service workerin ja selaimen
välimuistin taakse. `scripts/kuvakkeet.mjs` kirjoittaa `icon.svg`:n
tiivisteen `?v=`-parametriksi kaikkiin kuvakeosoitteisiin (`index.html`,
manifesti), ja `laatu.spec.ts` kaatuu jos versio ei vastaa kuvaketta. Kun
kuvake muuttuu, aja skripti. iOS:n kotivalikko ei silti päivitä kerran
lisättyä kuvaketta – se vaatii sovelluksen lisäämisen uudelleen.

## Istunnon työtapa

Kertyneet käytännöt, joita tämä tiedosto ei muuten kerro. Ne koskevat myös
uutta istuntoa, joka ei näe aiempia keskusteluja.

- **Kieli:** käyttäjälle suomeksi, kuten koodin kommentit, testien nimet ja
  commit-viestit. Käyttäjän sähköpostiosoite ei kuulu repoon eikä ulkoisiin
  pyyntöihin; palauteosoite (`lib/palaute.ts`) tulee käyttäjältä.
- **Erän kulku:** suunnitelma → kysymys käyttäjälle, jos jokin kohta on
  ristiriidassa tämän tiedoston kanssa → toteutus pieninä committeina → testit
  ja sabotointi → kuvat → haara-CI vihreäksi → käyttäjä kokeilee betassa →
  `main` vain luvalla. Erä nostaa version ja kirjoittaa muutoslokin.
- **Jokainen uusi testi sabotoidaan kerran:** koodia muutetaan niin, että
  testin pitää kaatua, ja tarkistetaan että se kaatuu oikeasta syystä. Kaksi
  ansaa: sabotaasin on käännyttävä (muuten `tsc` kaataa esikatselupalvelimen ja
  «kaatuminen» on väärä), ja tiedosto palautetaan omasta kopiosta eikä
  `git checkout`illa, joka hävittäisi keskeneräisen työn. Jos sabotaasi menee
  läpi, testi ei mittaa sitä mitä luultiin – korjaa testi.
- **Epävakaa testi tutkitaan, ei uusita.** Toista `--repeat-each=20`,
  kuormassa koko sarja; lue CI:n loki. Yksi «epävakaa» testi oli oikea vika
  («capo 3» → «apo 3»).
- **«Yhdistä ja julkaise»** tarkoittaa: haara on `main`in jatke
  (`git merge-base --is-ancestor origin/main HEAD`), viedään fast-forwardina
  (`git push origin HEAD:refs/heads/main`), ja julkaisuajo seurataan loppuun.
- **CI:n seuranta tässä ympäristössä:** `gh`-komennoista toimii vain REST,
  esim. `gh api "repos/<omistaja>/<repo>/actions/runs?head_sha=<sha>"`,
  `…/runs/<id>/jobs` ja lokit `…/actions/jobs/<id>/logs`.
- **Asetuksia joita istunto ei voi tehdä** (GitHubin ympäristösäännöt ja
  repon nimi, Dropboxin ja Googlen konsolit, DNS) pyydetään käyttäjältä
  täsmällisin askelin; esto kerrotaan eikä sitä kierretä.

## Julkaisu

Push `main`-haaraan ajaa testit ja julkaisee GitHub Pagesiin
(`.github/workflows/deploy.yml`) oikean sovelluksen juureen ja testiversion
`/beta/`-polkuun. `deploy` on `needs: build`, joten punainen ajo ei julkaise
mitään. Sama ajo käynnistyy myös `claude/**`-haaroissa: testit ajetaan
(WebKit-kate ennen `main`ia), ja vihreästä ajosta julkaistaan **beta = haara**
ja juureen `main`in build ennallaan – haaraa ei koskaan julkaista oikeaksi
sovellukseksi. Pages-julkaisu korvaa koko sivuston, joten haara ja `main`
kuuluvat samaan `concurrency`-ryhmään. Haaran julkaisu vaatii
`github-pages`-ympäristön haarasäännön (`claude/*`); ilman sitä `deploy-beta`
hylätään, mutta se on `continue-on-error` eikä punaa ajoa.

Mitä tehdään seuraavaksi ja miksi siinä järjestyksessä: `SUUNNITELMA.md`.
