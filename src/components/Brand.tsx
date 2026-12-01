/**
 * Sovelluksen nimi kirjaston yläpalkissa logona: sointu Am7 istuu
 * «chord»-osan c-kirjaimen yllä, kuten sointu ankkuroituu merkkiin lehdellä.
 *
 * Nimi on tekstiä eikä kuva, jotta teema vaihtaa värit eikä kuvaa tarvitse
 * ladata. Sointu on CSS:n `::before`-sisältö eikä elementti: tekstisisältö
 * pysyy pelkkänä nimenä (haku, kopiointi, testit), ja ruudunlukijalle nimi
 * annetaan erikseen, koska jaettu teksti luettiin muuten paloina.
 */
export default function Brand({ name }: { name: string }) {
  const i = name.toLowerCase().indexOf('chord');
  if (i < 0) return <h1 className="brand">{name}</h1>;
  return (
    <h1 className="brand brand-logo" aria-label={name}>
      {name.slice(0, i)}
      <span className="brand-chord">{name[i]}</span>
      {name.slice(i + 1)}
    </h1>
  );
}
