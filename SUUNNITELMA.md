# Enchordedin kehityssuunnitelma

Tämä tiedosto kertoo **mitä tehdään seuraavaksi ja miksi siinä järjestyksessä**.
Arkkitehtuurin säännöt ja niiden perustelut ovat `CLAUDE.md`:ssä; tänne kuuluu
järjestys, avoimet päätökset ja tiedossa oleva velka.

Tavoite on oikea tuote keikkailevalle muusikolle ja lauluntekijälle: sointu- ja
sanoituslaput, jotka toimivat lavalla, ja omat laulut, jotka pysyvät tallessa.

Päivitetty 2.12.2026: järjestys uusittu erästä 5 eteenpäin markkinakatsauksen
perusteella. Erät 1–4 ennallaan. (1.12.2026: erät 3a, 3b ja 4 tehty; sen
jälkeen myös settilistan raahausjärjestys ja oma PDF-vienti. 2.12.2026: erä 5
tehty haarassa, versio 0.5.0. 3.12.2026: nimenvaihto loppuun – repo, osoite
`…github.io/enchorded/`, kanta ja avaimet; kirjasto siirtyy laitteella itsestään.)

## Järjestys

| # | Erä | Tila |
|---|-----|------|
| 1 | Laatuerä | tehty |
| 2 | Live-tila keikkakuntoon | tehty |
| 3a | Visuaalinen järjestelmä «Iltarusko» | tehty |
| 3b | Käytön rakenne: lista, soinnun lisäys, lakanat | tehty |
| 4 | Melodiat nuotteina ja tabina | tehty |
| 5 | Betan edellytykset: versio, palaute, testiosoite, ensikäyttö | tehty |
| 6 | ChordPro-tuonti ja -vienti (`docs/era-6-chordpro.md`) | |
| 7 | Lavan perusvarusteet: polkimet, tempo ja kestot, laulun jakaminen | |
| 8 | Beta oikeilla muusikoilla | |
| 9 | Synkronointi ja kevyempi varmuuskopio | |
| 10 | Natiivikuori, sovelluskaupat ja maksut | |
| 11 | Kirjoittajan työkalut: riimit, tavut, otteet, versiohistoria | |

Järjestyksen logiikka erissä 1–4: ensin se mikä voi hävittää työtä tai pettää
lavalla, sitten ulkoasu kokonaisuutena, ja vasta sen päälle uudet ominaisuudet.
Jokainen ominaisuus on tähän asti lisännyt oman rivinsä tai lakanansa, joten
suunnittelukierros kannattaa tehdä **ennen** nuotteja eikä niiden jälkeen.

Erästä 5 eteenpäin kysymys vaihtuu: sovellus on teknisesti valmiimpi kuin
markkinavalmis. Muusikko ei ota sitä keikalle, jos hänen laulunsa ovat jo
toisessa sovelluksessa (ei tuontia), jos sivua ei voi kääntää jalalla
(ei polkimia) tai jos hän ei tiedä mitä versiota käyttää (ei versiota eikä
palautekanavaa). Siksi betaa edeltää kolme pientä erää, jotka poistavat juuri
nämä esteet, ja **beta tulee ennen synkronointia ja natiivikuorta**: niiden
suunnittelu hyötyy siitä, miten oikeat käyttäjät laitteita oikeasti
käyttävät. Uudet avaukset (erä 11 ja «Myöhemmin») odottavat betan tuloksia.

## 1. Laatuerä — tehty

Arviossa löytyneet viat ja työkaluvelka.

- **Live-tilan nopeus** näkyi puhelimessa muodossa «S.». Nyt yksi säädin
  (− luku +), ja ohjainrivi mahtuu 375 pikseliin yhdelle riville.
- **Editorin sivuvieritys** vei osioiden otsikot ja rivien asetuspainikkeet
  näkyvistä. Ne pysyvät nyt paikallaan.
- **Rivilakanan valinnat** olivat sointujen tasalevyisellä fontilla.
  Tasalevyinen on nyt vain nuottikuvalla (`.chip-row.notation`).
- **Kantavirheet näkyvät.** Parikymmentä kohtaa kirjasi epäonnistuneen
  tallennuksen vain konsoliin. Nyt ne kulkevat yhden kanavan kautta
  (`lib/failures.ts`) ja näkyvät punaisena ilmoituksena. Nauhoite, jonka
  tallennus epäonnistui, ei enää katoa sanomatta.
- **Virheraja.** Renderöintivirhe ei jätä ruutua valkoiseksi, vaan näyttää
  näkymän josta saa varmuuskopion.
- **Kotiruutukuvakkeet** PNG:nä (iOS ei käytä SVG:tä).
- **Playwright 1.63**, Vite ja Vitest päivitetty; `npm audit` on puhdas.
- **CI ajaa testit myös kehityshaaroissa**, julkaisu vain `main`ista. WebKit-kate
  saadaan nyt ennen julkaisua eikä sen hetkellä.

Tarkoituksella siirretty eteenpäin: pitkän rivin rivitys live-tilassa (erä 2,
vaatii päätöksen – ks. alla) ja linteri (velkalistalla).

## 2. Live-tila keikkakuntoon — tehty

Live-tila on se näkymä jonka varassa keikka on, joten sen viat painavat eniten.

**Pitkän rivin rivitys — tehty.** Näytölle mahtumaton rivi taittuu sanarajasta
ja soinnut seuraavat sanojaan; sointurivi taittuu tahtiviivasta. Rivitys on
laitekohtainen: puhelin taittaa, iPad näyttää rivin kokonaisena. Tuloste ei
rivity.

Omat merkinnät seuraavat sanaansa näytöltä toiselle. Ne tallennetaan edelleen
suhteessa taittamattomaan riviin, ja taitto on pelkkä näyttömuunnos, joten
tallennusmuotoon ei tarvinnut koskea eikä vanhoja merkintöjä muuntaa.

Tiedossa olevat rajat:

- **Usean rivin yli piirretty iso kuvio** (laatikko kertosäkeen ympärillä) ei
  täsmää toisella laitteella: taitettu kertosäe on korkeampi kuin taittamaton,
  eikä kuvio voi venyä sen mukana.
- **Sointurivin korkeudelle sijoitettu merkintä** voi taitettuna osua edellisen
  näyttörivin päälle, jos sen kohdalla ei ole sointuja – jatkorivillä ei
  silloin ole sointuriviä lainkaan.
- **Taittokohdan yli menevä alleviivaus** jakautuu kahdeksi.
- **iPhonella ja iPadilla kokeilematta**: testattu selaintestein puhelimen ja
  tabletin kokoisilla näytöillä, ei oikeilla laitteilla eikä Apple Pencilillä.

**Transponointi live-tilassa — tehty.** Säätörivillä − ½ ja + ½, sävellaji
niiden välissä ja paluu alkuperäiseen. Muutos on sama kuin editorissa ja
tallentuu lauluun; etumerkit valitaan kohdesävellajin mukaan.

**Setin selaus — tehty.** Seuraavan laulun nimi ja sävellaji näkyvät
selauspainikkeessa, ja laulun lopussa on iso «Seuraava»-painike siinä kohdassa
johon vieritys pysähtyy.

**Ohjainpalkin tila — tehty.** Toistorivillä on vain kesken soiton tarvittavat
säätimet; tekstikoko ja sävellaji ovat säätöpainikkeen takana. Piirtotilassa
näkyvät vain työkalut ja «Valmis» – kaksi riviä aiemman kolmen tai neljän
sijaan.

Jäi tekemättä tai havaittiin matkalla:

- **Piirtotilasta ei pääse suoraan seuraavaan lauluun eikä pois live-tilasta**:
  ensin «Valmis». Usean laulun merkitseminen peräkkäin vaatii siksi kaksi
  napautusta enemmän per laulu kuin ennen.
- **Editorin transponointi ei valitse etumerkkejä sävellajin mukaan**, live-tilan
  valitsee. Editorissa ne vaihdetaan ♭/♯-painikkeilla; yhtenäistäminen kuuluu
  suunnittelukierrokseen.
- **Laulun vaihto pyyhkäisemällä** puuttuu; vaihto on painikkeista.

## 3. Käyttöliittymän suunnittelukierros

Kierros jaettiin kahtia, koska ulkoasu ja käytön rakenne ovat eri riskejä:
ulkoasu ei muuta sitä mitä painetaan, rakenne muuttaa.

### 3a. Visuaalinen järjestelmä — tehty

Suunta valittiin neljästä luonnoksesta (A Lavavalo, B Nuottivihko, C Rakenne,
D Iltarusko); valinta oli **D**, tekijän sivuston ja työtilan perhe, ja
otsikoihin hillitty kirjasin jonka lisenssiä ei tarvitse miettiä.

- Väritokenit kahdelle teemalle, valinta asetuksissa (laitteen mukaan, vaalea,
  tumma). Korostus = musiikki, oranssi = huomio.
- Omat kirjasimet sovelluksen mukana (Space Grotesk, Raleway, Red Hat Mono;
  SIL OFL). Lehden merkki 0,6 em ja rivikorkeus kiinteä, jotta merkinnät eivät
  siirry.
- Musteet teeman mukaan: valkoinen muste näkyy vaalealla ja paperilla.
- Laululista viivoitettuna sivuna, sävellaji omassa sarakkeessaan; setit
  välilehtinä. Kirjaston yläreunassa iltarusko.
- Editorissa kirjoitettava rivi erottuu reunaviivalla.
- Live-tilassa edistymisviiva oranssista turkoosiin, pyöreä toistopainike.
- Korjattu: pitkän laulun rivin kohdistus vieritti rivin alun soinnut
  asetuspainikkeen alle.

Tarkistamatta: iPhonen tilapalkki vaalealla teemalla (`black-translucent`
piirtää valkoisen tekstin sovelluksen päälle), ja Raleway oikealla laitteella.

### 3b. Käytön rakenne — tehty

- Laululistassa on ennen ensimmäistä laulua kaksi riviä neljän sijaan:
  setit välilehtinä ja haku, jonka vieressä suodatinpainike avaa tagit ja
  järjestyksen. Valitut tagit näkyvät myös paneelin ollessa kiinni.
- Soinnun paikka näkyy kohdistetun rivin yllä lokerona, ja laulun soinnut
  ovat rivin työkaluissa pikavalintoina.
- Rivilakanassa tallennus on asetusten alla ja heti tapahtuvat toiminnot
  omana ryhmänään. Rivin kuvake on kolme pistettä.
- Laulun nimi näkyy yläpalkissa vasta kun nimikenttä on vierinyt sen alle.
- Selaimen `prompt`/`confirm` korvattu omilla lakanoilla; kaikki lakanat ovat
  dialogeja (Esc, Tab, kohdistuksen palautus).
- Kirjaston yläpalkin iltarusko on ohut horisonttiviiva, ja tekstipainikkeet
  ovat 40 px (palaute iPhonelta).

Arviossa löytyneet kohdat (kaikki käsitelty yllä):

- **Laululistassa on neljä ohjainriviä** ennen ensimmäistä laulua (setit, haku,
  tagit, järjestys).
- **Soinnun lisääminen ei näy mistään.** Se tehdään napauttamalla tyhjää riviä
  tekstin yllä; vihje on vain hiiren työkaluvihjeenä. Ensikäytön opastus puuttuu.
- **Rivilakanassa on asetuksia ja toimintoja sekaisin.** Asetukset vaativat
  tallennuksen, toiminnot tapahtuvat heti.
- **Laulun nimi on editorissa kahdesti** (yläpalkki ja kenttä).
- **Selaimen omat kyselyikkunat** (`prompt`, `confirm`) setin nimeämisessä ja
  poistoissa näyttävät vierailta asennetussa sovelluksessa.
- **Lakanoilta puuttuvat dialogin perusominaisuudet**: Esc ei sulje, kohdistus
  ei pysy lakanassa, eikä ruudunlukija tiedä että kyse on dialogista.
- Rivin asetuskuvake on merkitykseltään arvoituksellinen.

## 4. Tabulatuuri ja nuotit lapun sisään

Tarve: sointulapun sisään lyhyt melodia – intro, riffi, välisoitto –
tabulatuurina tai nuottiviivastolla. Tarkoitus on laajentaa laululappua, ei
korvata nuottipaperia tai nuottisovellusta.

**Tehty (erä 4):** melodiarivi (`LyricLine.melody`) nuottiviivastona,
kitaratabi kytkettävissä nuottien alle (kirjasto laskee otteet), syöttö
pianokoskettimella ja valinta viivastolta tai tabista, tahtilaji, kohotahti,
kertausmerkit ja transponointi laulun mukana. Päätökset, jotka poikkeavat
alla olevasta alkuperäisestä suunnitelmasta:

- **abcjs hyväksyttiin** ainoaksi poikkeukseksi riippuvuussääntöön, laiskasti
  ladattuna. Oma ladonta olisi ollut iso työ.
- **Tallennus sävelkorkeuksina eikä ABC-tekstinä**: transponointi on
  yhteenlasku, eikä virheellistä merkintää voi syntyä.
- **Itse kirjoitettava tabi jäi pois**; automaattinen riitti ensimmäiseksi.

**Myöhemmin:** ABC-kirjoitus ja -liittäminen niille joille se on luontevaa
(abcjs:n jäsennin antaa nuotit, `melodyToAbc` on jo vastasuunta), 1./2. maali,
soitto ääneen, itse kirjoitettava tabi, kapo ja viritys, melodian tunnistus
tekstituonnissa.

Alla alkuperäinen suunnitelma sellaisenaan.

Molemmat ovat **uusi rivilaji**, samalla tavalla kuin sointutahtirivi. Säännöt
ovat samat kuin muillakin uusilla lajeilla: erotteleva kenttä, ja vanhalle
lukijalle vaaraton (`text: ''`, `chords: []` mukana).

**Tabulatuuri ensin.** Tabi on luonteeltaan tasalevyistä tekstiä, joten nykyinen
lehti latoo sen lähes sellaisenaan ja tuloste toimii ilman ladontaa. Työ on
syöttönäkymässä: kielet × kohdat, napautus ja nauhan numero.

**Nuottiviivasto toisena.**

- Tallennusmuodoksi ABC-notaatio: tekstiä, joten se kulkee varmuuskopiossa ja
  yhdistämisessä, ja melodia voidaan transponoida sointujen mukana.
- Rajataan lyhyisiin, 1–4 tahdin pätkiin. Kokonaista partituurieditoria ei
  tehdä.
- Syöttö puhelimella on vaikein osa: sävelkorkeus napauttamalla viivastoa,
  kesto painikeriviltä.

> **Avoin päätös.** Piirtämiseen joko valmis kirjasto (esim. abcjs) tai oma
> ladonta. Kirjasto rikkoo periaatteen «ei ajonaikaisia riippuvuuksia Reactin
> lisäksi» ja on todennäköisesti nykyistä sovellusta suurempi, joten se
> ladattaisiin vain lauluille joissa on nuotteja. Oma nuottiladonta
> (palkitus, välistys, etumerkit) on iso työ, jota ei suositella.

## 5. Betan edellytykset — tehty

**Tehty (erä 5, versio 0.5.0):**

- **Testiosoite** `/enchorded/beta/` omalla kannalla ja avaimilla
  (`enchorded-beta`), omalla kotiruudun nimellä ja BETA-merkillä. Haaran push
  julkaisee betan, `main` molemmat. Oikean sovelluksen tallennuksen nimet eivät
  muuttuneet, ja yksikkötesti vartioi sitä.
- **Versio ja muutosloki** asetusten Tietoja-osiossa (versio, commit, päivä);
  muutosloki kaksikielisenä tiedostona.
- **Palaute sähköpostilla** asetuksista ja kaatumisnäkymästä, versio ja laite
  valmiina viestissä. Painike on piilossa kunnes osoite on asetettu.
- **Ensikäyttö**: esimerkkilaulu tyhjään kirjastoon (pyydettäessä) ja
  asennusohje iOS:lle ja Androidille; iOS-ohje varoittaa, että kotiruudun
  sovelluksella on oma kirjastonsa.
- **Laulun monistus** merkintöineen; nauhoitteet jäävät alkuperäiseen.
- **Velka**: service worker siivoaa vanhat tiedostot ja pysyy omassa
  kanavassaan; `lib/sync`:n virheet ovat koodeja ja käännetään; epävakaista
  testeistä yksi oli oikea vika (kirjoitettava tekstikenttä menetti
  ensimmäisen merkkinsä, kun kannan luku palasi myöhässä) ja kaksi
  testin ajoitusvirhettä.

**Avoinna erän jälkeen:**

- **Palauteosoite** puuttuu; se asetetaan `src/lib/palaute.ts`:ään.
- **iOS 26:n asennuspolku** (Jaa-painike •••-valikon takana) on tarkistettava
  oikealla iPhonella, samoin asennusohjeen sanamuoto suomeksi.
- **Haaran beta-julkaisu** vaatii `github-pages`-ympäristön haarasäännön
  (`claude/*`), ja betan Dropbox-kirjautuminen paluuosoitteen
  `…/enchorded/` ja `…/enchorded/beta/`.
- **Käyttötilasto** jätettiin tästä erästä tarkoituksella pois: palvelu ja
  tietosuojaseloste päätetään ennen erää 8.

Alla alkuperäinen suunnitelma.

Pieni erä, jonka jälkeen sovelluksen voi antaa vieraalle ihmiselle. Kaikki
kohdat on mainittu aiemmin tässä tiedostossa, mutta ne eivät kuuluneet mihinkään
erään.

- **Versionumero ja muutosloki näkyviin** asetuksiin. Palautteesta on hyötyä
  vain jos tiedetään mistä versiosta se on.
- **Palautekanava** sovelluksen sisältä (lomake tai sähköposti, jossa versio
  ja laite valmiina). GitHub Issues on liian korkea kynnys muusikolle.
- **Erillinen testiosoite** (esim. haaran oma Pages-polku tai toinen
  julkaisukohde), jotta `main` ei ole ainoa paikka jossa muutosta voi kokeilla
  puhelimella. Betan aikana tämä on välttämätön: testaajien laulut ovat
  tuotantosovelluksessa.
- **Ensikäyttö**: esimerkkilaulu (sanat, soinnut, osiot, sointurivi), ja ohje
  kotiruudulle asentamiseen. iOS 26:ssa asennus vaatii useita napautuksia, eikä
  sitä löydä kukaan ilman ohjetta.
- **Laulun monistus** (luvattu aiemmin, pieni).
- **Velka, joka osuisi betaan**: epävakaat selaintestit (ne voivat pysäyttää
  betakorjauksen julkaisun), service workerin vanhojen tiedostojen siivous, ja
  `lib/sync`:n kovakoodattu suomi i18n:n kautta.
- **Ilman sisältöä kulkeva käyttötilasto** (valinnainen, kytkettävissä pois):
  vain tapahtumat kuten «laulu luotu», «live-tila avattu», ei koskaan
  sanoituksia, nimiä eikä ääntä. Betan mittarit (erä 8) tarvitsevat tämän.
  Ratkaistava ennen toteutusta: palvelu (evästeetön, EU:ssa) ja tietosuojaseloste.

## 6. ChordPro-tuonti ja -vienti

Erillinen määrittely: `docs/era-6-chordpro.md`.

ChordPro on sointulappujen yleinen tiedostomuoto, ja lähes kaikki
lavasovellukset (OnSong, SongbookPro, Songbook Buddy, SongSheet Pro) ja
Songcraft lukevat sitä. Ilman tuontia betatestaaja ei siirrä kirjastoaan, eikä
ilman vientiä uskalla aloittaa: vienti on lupaus, ettei data jää lukkoon.
ChordPro on **vaihtomuoto, ei varmuuskopio** – merkinnät ja nauhoitteet eivät
mahdu siihen, ja JSON-varmuuskopio pysyy ainoana häviöttömänä muotona.

## 7. Lavan perusvarusteet

- **Sivunkääntöpolkimet.** Live-tila kuuntelee nyt vain välilyöntiä ja Esciä.
  Polkimet lähettävät näppäinpainalluksia: AirTurnin oletustila on nuolet
  ylös/alas, muissa tiloissa vasen/oikea, PageUp/PageDown sekä välilyönti ja
  Enter. Kaikki luetaan; toiminto (vieritä ruudullinen / seuraava laulu
  setissä) valitaan asetuksista. Testataan oikealla polkimella ennen
  merkitsemistä tehdyksi – iPadOS ohjaa nuolinäppäimet osin omaan
  painikenavigointiinsa.
- **Tempo ja kesto.** `Song.tempo` (BPM) ja `Song.duration` valinnaisina
  kenttinä; ChordPro-tuonti on jo tallentanut ne `Song.meta`:an (erä 6), joten
  ne siirretään omiin kenttiinsä. Setin kokonaiskesto setin otsikkoon.
  Metronomi ja sisäänlaskenta eivät kuulu tähän erään.
- **Laulun ja setin jakaminen.** Yksi laulu tai koko setti jakovalikkoon
  ChordPro- tai PDF-tiedostona (erän 6 vienti + `shareBlob`). Bändikaverille
  lähetetty lappu on sovelluksen paras mainos.

## 8. Beta oikeilla muusikoilla

10–30 muusikkoa Suomesta, joista vähintään 5 käyttää sovellusta oikealla
keikalla. Kesto 4–6 viikkoa. Betan aikana tehdään vain korjauksia ja pieniä
parannuksia, ei uusia ominaisuuksia.

Ennen betaa:

- avoimet tuotepäätökset (alla) lukittu
- tavaramerkki- ja nimitarkistus tehty (PRH, EUIPO, sovelluskaupat,
  verkkotunnus)
- mittarit sovittu: aktivointi (ensimmäinen laulu, jossa sanoja ja vähintään
  kolme sointua, 10 minuutin sisällä), pysyvyys viikoilla 1 ja 4, live-tilan
  käyttö yli 20 minuuttia yhtäjaksoisesti (keikan merkki), suositteluhalukkuus
- vaihtotesti: OnSong- tai SongbookPro-käyttäjä siirtää 20 omaa lauluaan alle
  15 minuutissa

Betan lopussa portti erään 10: viisi keikkakäyttäjää, ei yhtään kadonnutta
laulua.

## 9. Synkronointi ja kevyempi varmuuskopio

«Kirjoitin puhelimella, soitan iPadilta» on keikkamuusikon tavallisin tilanne,
eikä yhdistävä varmuuskopio riitä siihen: poistettu laulu palaa, ja tagin
lisäys voi voittaa toisen laitteen sanoitusmuokkauksen.

- **Hautakivet** poistoille, jotta poisto leviää.
- **Kenttäkohtainen yhdistäminen** (sanoitus, soinnut, tagit, sävellaji
  erikseen) koko tietueen `updatedAt`in sijaan.
- **Äänet erillisinä tiedostoina** pilveen eikä base64:nä JSONiin.
- Edelleen käyttäjän omaan Dropboxiin tai Driveen, ei omaa palvelinta.

Betan havainnot ratkaisevat, kuinka pitkälle mennään: jos testaajat käyttävät
yhtä laitetta, riittää että poistot leviävät.

## 10. Natiivikuori, sovelluskaupat ja maksut

iOS:n PWA-rajoitukset tulevat vastaan oikeassa tuotteessa: selain saa häätää
tallennustilan, asennus kotiruudulle on monelle vieras, eikä taustatoimintoja
ole. Arkkitehtuuri on jo valmisteltu tähän – selain-API:t ovat omissa
moduuleissaan (`db.ts`, `recorder.ts`, `print.ts`, `reload.ts`, `sync/`).

- Capacitor-kuori, App Store ja Google Play.
- Sovelluksen oma osoite verkkotunnuksen alle (nyt `…github.io/enchorded/`;
  verkkotunnus on landing pagella). Uusi alkuperä ei näe laitteella olevaa
  kirjastoa, joten siirtymäpolku on varmuuskopio vanhassa osoitteessa →
  palautus uudessa; tehdään kerran, natiivikuoren yhteydessä.
- Nimenvaihdon siirron (`lib/muutto.ts`) ja sen vanhojen nimien poisto, kun
  mikään laite ei enää aja nimenvaihtoa edeltävää versiota.
- Maksut sovelluskaupan kautta hinnoittelupäätöksen mukaan.
- Kauppasivu (nimi, avainsanat, kuvakaappaukset) suomeksi ja englanniksi.

## 11. Kirjoittajan työkalut

Betan jälkeen ja vain jos betan tulokset tukevat lauluntekijäpainotusta:

- **Riimiapu ja tavulaskuri suomeksi ja englanniksi.** Suomenkielistä
  riimiapua ei ole kilpailijoilla.
- **Nauhoite kiinni riviin tai osioon**: «mikä nauhoite kuuluu mihin
  säkeistöön».
- **Sointuotteet ja kapo** kitaralle, ukulelelle ja pianolle.
- **Versiohistoria** laululle.
- **Äänitiedoston liittäminen** lauluun (aiemmin sovittu), silmukka ja
  hidastus harjoitteluun.

## Myöhemmin

Ei järjestyksessä, eikä ennen kuin maksavia käyttäjiä on:

- **Bänditila**: jaettu setti, live-tilan vieritys ja laulun vaihto kaikkien
  laitteisiin. Vaatii palvelimen.
- **Tekijänoikeustiedot**: tekijät, osuudet, ISWC, Teosto-ilmoitukseen
  valmisteleva vienti.
- **Yhteiskirjoitus** reaaliajassa. Vaatii palvelimen.
- **Valinnainen kirjoitusapu tekoälyllä**, joka pitää sanat käyttäjän omina:
  hyräily → melodiarivi, nauhoite → sointuehdotus. Ei generoituja sanoituksia
  oletuksena.
- Melodiat (erän 4 jatko): ABC-kirjoitus, 1./2. maali, soitto ääneen, itse
  kirjoitettava tabi, kapo ja viritys. ABC:n **tuonti** tehdään jo erässä 6.
- Metronomi ja sisäänlaskenta.

## Työtapa

- **Yksi erä kerrallaan**: suunnitelma → toteutus → jokainen uusi testi
  sabotoidaan → kuvakaappaukset puhelimen koolla → CI vihreäksi haarassa →
  `main`.
- **Kuvakaappaus on osa tarkistusta, ei lisä.** Jokaisessa erässä se on
  löytänyt vian jota testit eivät nähneet.
- **Oikeat laitteet joka erän jälkeen.** CI:n WebKit ei ole iPhonen Safari, ja
  Apple Pencil -viat ovat löytyneet vain käsin.
- **Viat ja ideat GitHub Issuesiin**, ei keskusteluun.

- **Testiversio ennen `main`ia.** Haaran push julkaisee sen
  `/enchorded/beta/`-osoitteeseen omalla kirjastollaan; muutos kokeillaan
  puhelimella siellä, ja `main` päivittää oikean sovelluksen.
- **Erä nostaa versiota ja kirjoittaa muutoslokin** (`lib/muutokset.ts`).

Vielä tekemättä:

- **Linteri.** Ei erään sidottu; otetaan käyttöön kun jokin erä joka tapauksessa
  koskee työkaluihin.

## Avoimet tuotepäätökset

- **Nimi: Enchorded** (päätetty 27.11.2026; samaa perhettä kuin Ensounded
  Studio). Tarkistamatta: sovelluskaupat, verkkotunnukset (.com/.app/.fi),
  tavaramerkit (PRH, EUIPO) ja some-tunnukset; yleinen verkkohaku ei löytänyt
  samannimistä. Lähin on «enChord»-niminen iPad-sovellus. Verkkotunnus on
  hankittu ja sillä on landing page (`enchorded-site`); sovellus on
  `…github.io/enchorded/` natiivikuoreen asti. Repo, osoite ja sisäiset nimet
  vaihdettiin 3.12.2026.
- **Hinnoittelu** ja se, mikä on maksullista. *Ehdotus (markkinakatsaus
  1.12.2026):* ilmaisversio ilman laulumäärän rajaa – lauluntekijän kirjasto
  kasvaa ideoista, ja raja osuisi juuri ydinkäyttäjään. Pro (setit, polkimet,
  merkinnät, melodiat, synkronointi, vienti) kuukausi- tai vuositilauksena
  **ja** kertaostona, koska palvelinkuluja ei ole ja tilausväsymys on
  kilpailijoiden heikkous. Hinnat testataan betan jälkeen. Lukittava ennen
  erää 10.
- **Synkronointi vai varmuuskopio.** Nyt laitteiden välillä on yhdistävä
  varmuuskopio, ei synkronointia. *Ehdotus:* betassa se sanotaan suoraan
  («varmuuskopio, ei synkronointi»), ja oikea synkronointi tehdään erässä 9
  betan havaintojen mukaan.
- **Kohderyhmän painotus**: keikkaileva cover-muusikko vai lauluntekijä.
  Nuottiominaisuus ja live-tila palvelevat ensimmäistä, nauhoitteet ja ideat
  jälkimmäistä. *Ehdotus:* lanseerataan **soittavalle lauluntekijälle, joka
  myös keikkailee** – se on ainoa ryhmä jota mikään kilpailija ei palvele
  kokonaan (idea → lappu → lava samassa sovelluksessa). Cover-keikkailija on
  toinen aalto, kun ChordPro-tuonti ja polkimet ovat valmiit. Lukittava ennen
  erää 8.

## Tiedossa oleva velka

- **Varmuuskopio pakkaa äänet base64:nä yhteen JSON-tiedostoon.** Kasvaa
  nopeasti; äänitiedostojen liittäminen pahentaa tilannetta.
- **Poistot eivät leviä laitteelta toiselle**: poistettu laulu palaa tuonnissa.
- **PDF:n kirjasimet ovat vakiokirjasimia** (Courier, Helvetica), eivät
  sovelluksen omia, ja muut kuin WinAnsi-merkit korvautuvat «?»:llä. Omien
  kirjasinten upotus vaatisi TrueType-alijoukon tekemisen.
- **Tagin lisäys nostaa laulun muokkausaikaa**, joten se voi yhdistämisessä
  voittaa toisella laitteella tehdyn sanoitusmuokkauksen. Koko tietueen tason
  sääntö, sama kuin transponoinnissa.
- **`LiveView.tsx` on 750 riviä ja `styles.css` 1 800 riviä yhdessä
  tiedostossa.** Ei kiireellinen; pilkotaan kun niihin seuraavan kerran
  kosketaan (erä 2 ja 3).
- **iOS-Safarilla todentamatta**: blobin tallennus kantaan, näppäimistön
  käsittely ja Dropbox-luvat on testattu vain CI:n WebKitillä tai ei lainkaan.

Velan sijoitus eriin: poistojen leviäminen, tagin ja muokkausajan
sekoittuminen sekä base64-äänet → erä 9. iOS-Safarilla todentamatta olevat
kohdat → testataan oikeilla laitteilla ennen erää 8 ja uudelleen erässä 10.

Aiemmin sovittua, vielä tekemättä: äänitiedoston liittäminen lauluun (→ erä
11).
