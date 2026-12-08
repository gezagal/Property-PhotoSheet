// A minta értékbecslés (.doc) általános, nem ingatlanspecifikus szövegrészei.
export interface TextBlock {
  kind: 'h' | 'p' | 'li';
  text: string;
}

export const DEFAULT_LIMITING_CONDITIONS: string[] = [
  "Megbízó tudomásul veszi, hogy az értékelés környezetvédelmi és diagnosztikai vizsgálat elvégzésére nem terjed ki, Megbízott az értékelést szemrevételezés és a Megbízó adatszolgáltatásai alapján készíti. A rendelkezésünkre bocsátott adatok, dokumentumok, információk valóságát és teljességét a Megbízó szavatolja.",
  "Az értékelést követően bekövetkezett bármilyen nemű változásokért -bontás, gazdasági-erkölcsi avulás, gazdasági-környezeti körülmények megváltozása, gondatlanság, funkciótól eltérő használat, állagromlás, műszaki-fizikai elváltozás, engedély nélküli építés- melyek az ingatlan értékét befolyásolják, felelősséget nem vállalunk.",
  "A helyszíni szemle során földmérés, feltárás vagy épületfizikai, statikai és egyéb vizsgálat nem történt, a szemrevételezéssel nem látható vagy nem közölt rejtett hibák (esetleges veszélyes anyagok jelenléte) az értékelést nem érintik. Jogi vizsgálatot az átadott iratok tanulmányozásán túlmenően az értékelő nem végzett.",
  "A rendelkezésre bocsátott, valamint a szakértés alatt beszerzett adatok és információk, mint tudomásunk szerint helytállóak kerültek felhasználásra teljes körű ellenőrzés nélkül.",
  "Az értékelési szakvélemény csak teljes egészében értelmezhető, abból egyes megállapításokat vagy részleteket kiragadni, és önmagukban felhasználni nem szabad. Ezen értékelési szakvélemény Megbízó és Megbízott együttes beleegyezésével adható ki harmadik személynek.",
  "Az értékelő által meghatározott érték semmilyen összefüggésben nincs a megbízási díj nagyságával. Az értékmeghatározást nem befolyásolták a Megbízó személyes szempontjai, szakértő mindettől függetlenül állapította meg fenti értéket.",
  "Kijelentjük, hogy a vizsgált ingatlant illetően az elmúlt 3 évben a Megbízottnak tulajdonosi jogviszonya nem állt fenn.",
  "Az értékkel kapcsolatban kifejtett következtetések és vélemények érvényességének időpontját jelentésünkben feltüntettük. A jelentésben kifejezett vélemény a gazdaságnak a fenti időpontban fennálló helyzetén és a jelentésben feltüntetett valuta akkor érvényes vásárlóerején alapul.",
  "Ez a jelentés kizárólag a feltüntetett célra vagy célokra készült és más egyéb szándékkal nem használható fel, illetve más egyéb célú használata érvénytelen."
];

export const METHODOLOGY_TEXT: TextBlock[] = [
  {
    kind: "p",
    text: "Az értékelés a TEGOVA által javasolt módszer (EVS 2003.) és a termőföldnek nem minősülő ingatlanok értékének meghatározására vonatkozó, többször módosított, 25/1997. (VIII. 1.) PM rendeletnek, ill. a mindenkor hatályban lévő jogszabályi előírásoknak megfelelően készült."
  },
  {
    kind: "p",
    text: "Általános gyakorlat az, hogy kb. 30 MFt értékhatár felett az érték-megállapítás kétféle módszer alkalmazásával történik."
  },
  {
    kind: "h",
    text: "A módszerek leírása:"
  },
  {
    kind: "h",
    text: "Piaci összehasonlító adatok elemzésén alapuló értékelés:"
  },
  {
    kind: "p",
    text: "A piaci érték az a becsült összeg, amelyért egy ingatlan az értékelés időpontjában gazdát cserélhetne hajlandóságot mutató eladó és vevő között, tisztességes feltételek mellett zajló tranzakció keretében megfelelő piacra bocsátást követően, amelynek során mindkét fél jól informáltan, körültekintően és kényszer nélkül cselekedett."
  },
  {
    kind: "p",
    text: "A piaci összehasonlító adatok elemzésén alapuló értékelés fő módszerként üres telkeknél, valamint használatbavételi engedéllyel rendelkező lakó-, vagy üdülőingatlanoknál (lakások, családi házak, nyaralók) az elfogadható, az egyéb módszerek kizárólag második, ellenőrző módszerként alkalmazandók. A piaci összehasonlító módszernél az értékmutató a rövidebb vagy hosszabb távú piaci megítélés."
  },
  {
    kind: "p",
    text: "Az összehasonlító adatok elemzésén alapuló értékelés már megtörtént, konkrét és ismert adásvételi ügyletek árainak a vizsgált esetre való kiterjesztésével, összehasonlításával történik."
  },
  {
    kind: "h",
    text: "Az összehasonlító adatokon alapuló módszer fő lépései:"
  },
  {
    kind: "li",
    text: "1. Az alaphalmaz kiválasztása (a vizsgált ingatlanéhoz hasonló környezetben lévő, azonos típusú ingatlanok Az átlagtól jelentősen eltérő szélső értékeket az elemzés során figyelmen kívül kell hagyni)."
  },
  {
    kind: "li",
    text: "2. Összehasonlításra alkalmas ingatlanok kiválasztása, adatainak elemzése (csak azonos értékformákat / jogokat szabad összehasonlítani Az összehasonlító adásvételi árakat az általános forgalmi adó nélkül kell figyelembe venni)."
  },
  {
    kind: "li",
    text: "3. Fajlagos alapérték meghatározása (az elemzett összehasonlító adatokból kell meghatározni, általában területre vetítve)."
  },
  {
    kind: "li",
    text: "4. Értékmódosító tényezők elemzése (csak olyan jelentős, értéket befolyásoló tényező vehető fel, amely az összehasonlító adatok alaphalmazára nem jellemző)."
  },
  {
    kind: "li",
    text: "5. A fajlagos alapérték módosítása, fajlagos érték számítása (a módosító tényezők közül az értéket jelentősen befolyásolókat fel kell tüntetni, hatásukat számszerűen is meg kell határozni, ez alapján kell módosítani a fajlagos alapértéket)."
  },
  {
    kind: "li",
    text: "6. Végső érték számítása a fajlagos érték és az ingatlan mérete szorzataként."
  },
  {
    kind: "p",
    text: "Megjegyzés: Az összehasonlító adatok felhasználása adatvédelmi okokból csak nem beazonosítható módon történhet, a kínálati adatok sem tekinthetők teljesen megbízhatónak, összehasonlításra alkalmasnak, ezért ezek felhasználása során szakértői mérlegelés alapján biztonsági szorzóval korrigált értékeket veszünk figyelembe."
  },
  {
    kind: "p",
    text: "A piaci összehasonlító adatok elemzésén alapuló megállapításánál alkalmazott különleges megkötések:"
  },
  {
    kind: "p",
    text: "Az értékmódosító tényezők értéknövelő hatása a fajlagos alapérték 30%-os mértékét csak kivételes esetben, legfeljebb az alapérték 50%-ával haladhatja meg. Ilyenkor az értékelőt indoklási kötelezettség terheli."
  },
  {
    kind: "p",
    text: "Ellenőrző módszerként elsősorban a hozamszámításon alapuló módszert alkalmazzuk használatbavételi engedéllyel rendelkező (beépített) ingatlanok esetén ill. a költségalapú módszert épülő ingatlan esetében."
  },
  {
    kind: "h",
    text: "Hozam alapú módszer:"
  },
  {
    kind: "p",
    text: "A hozam alapú számítást fő módszerként a kereskedelmi célú ingatlanok, irodák, irodaházak és raktárak forgalmi értékének meghatározása során alkalmazzuk. A hozamszámításon alapuló értékelés az ingatlan jövőbeni hasznainak és az ezek megszerzése érdekében felmerülő kiadások különbségéből (tiszta jövedelmek) vezeti le az értéket. Ezt tehetjük bérleti díj vagy üzleti nyereség alapon is. Az érték megállapítása azon az elven alapszik, hogy bármely eszköz értéke annyi, mint a belőle származó tiszta jövedelmek jelenértéke. A jövedelemtermelő képesség vizsgálata során kétfajta szemléletmód alakult ki: az egyik egy naptári évre vonatkozó bevételeket és kiadásokat vesz figyelembe (direkt tőkésítés), a másik több évet átfogó módszer (DCF). A két modell közös jellemzője, hogy mindkettő esetében egy olyan tényezővel tőkésítjük a tervezett nettó jövedelmeket, amely arányban áll a vagyontárgy tulajdonjoga alapján várható befektetési kockázattal."
  },
  {
    kind: "h",
    text: "A hozamszámítás lépései összefoglalva:"
  },
  {
    kind: "li",
    text: "1. Az ingatlan lehetséges (alternatív) használati módjainak elemzése."
  },
  {
    kind: "li",
    text: "2. A jövőbeli bevételek és kiadások becslése használati módonként."
  },
  {
    kind: "li",
    text: "3. Jövőbeli pénzfolyamok felállítása használati módonként."
  },
  {
    kind: "li",
    text: "4. A tőkésítési kamatláb meghatározása."
  },
  {
    kind: "li",
    text: "5. A pénzfolyamok jelenértékének meghatározása."
  },
  {
    kind: "li",
    text: "6. A legmagasabb jelenérték kiválasztása, mint hozamszámításon alapuló érték."
  },
  {
    kind: "p",
    text: "Az értékelésnél az ingatlanok funkciója melletti optimális bérbe adhatóság adatait használjuk fel. A hasznosításból származó rendszeres bevételeket, bérleti díjakat az ingatlan saját adatainak, vagy piaci összehasonlító adatok felhasználásával határozzuk meg."
  },
  {
    kind: "p",
    text: "Az összehasonlító adatokból korrekciós tényezők alkalmazásával területegységre vetített fajlagos bérleti alapértéket határozunk meg. A tényleges, vagy számított bevételekből levonjuk a bérlőre át nem hárítható, rendszeres kiadásokat és a kihasználatlanságból adódó átlagos bevételkiesést. A számított érték az éves tiszta nyereség és a tőkésítési ráta hányadosa."
  },
  {
    kind: "p",
    text: "Az alkalmazott tőkésítési kamatláb - az ingatlan funkciója alapján - az adott ingatlantól, mint befektetéstől a piaci szereplők által elvárt megtérülési rátával egyenlő, általában 9-15 % között mozog."
  },
  {
    kind: "p",
    text: "A hozam elvű módszeren alapuló érték megállapításánál alkalmazott különleges megkötések:"
  },
  {
    kind: "p",
    text: "Az érték meghatározásának folyamatában a piaci érték meghatározásakor, ha a jelenlegi használat nem azonos a leggazdaságosabb és legjobb használattal, a jelenlegi használatot kell figyelembe venni. Nem lehet a szerződéssel lekötött bérleti díjaknál magasabbakat vélelmezni, még akkor sem, ha a piac ezeket elfogadná. A piaci szintnél magasabb tényleges bérleti díjakat csak a szerződéssel biztosított időtartamra lehet figyelembe venni. Az értékelés során csak reál (inflációtól megtisztított) kamatláb alkalmazható."
  },
  {
    kind: "h",
    text: "Költség alapú módszer:"
  },
  {
    kind: "p",
    text: "Építés (bővítés, korszerűsítés, felújítás) alatt lévő ingatlanok esetén is két módszer alkalmazandó. Ez esetben az ingatlan várható- és aktuális forgalmi értékét is meg kell határozni. Fő módszerként ez esetben is a piaci összehasonlító adatok elemzésén alapuló módszert javasolt elfogadni, de elfogadható a piaci tényezőkkel korrigált költség alapú érték is. Ha a környezeti avulási elem meghaladja a 20 százalékot, az értékelés ezen módszere a jelentős becslési pontatlanság miatt túl kockázatos, és ezért nem alkalmazható. A várható forgalmi érték megállapításánál abból a feltételezésből kell kiindulni, hogy az ingatlan a (jogerős építési engedélyezési) terveknek megfelelő műszaki tartalommal már 100% -ban elkészült. Ennek megfelelően a költség alapú értékelésnél a készültségi fokot 100%-osnak kell tekinteni, a befejezetlen állapot miatt értékcsökkenés nem vehető figyelembe. A piaci összehasonlító adatok elemzésén alapuló értékelésnél ugyancsak 100%-os készültségi fokot feltételezve, hasonló ingatlanok összehasonlításával kell a forgalmi értéket meghatározni."
  },
  {
    kind: "p",
    text: "A költségalapú érték-megközelítés lényege, hogy az ingatlan újra-előállítási költségéből le kell vonni az idő múlása miatti avulást, majd ehhez kell hozzáadni a felépítményekhez tartozó földterület értékét. Ennél a megközelítésnél az érték a bekerülés összege szerint alakul. Ez a módszer fejezi ki legkevésbé a tényleges piaci viszonyokat. Építés alatt lévő létesítménynél, károsodott létesítménynél, takart műtárgynál, valamint olyan esetekben alkalmazható, ha más módszer nem áll rendelkezésre."
  },
  {
    kind: "h",
    text: "A módszer fő lépései:"
  },
  {
    kind: "li",
    text: "1. A telekérték meghatározása (annak üres állapotban való értékelésével)."
  },
  {
    kind: "li",
    text: "2. A felépítmény újraépítési vagy pótlási költségének meghatározása (a pótlási költség olyan szerkezeteket és építési munkát takar, amellyel az értékelés időpontjában a meglévő funkciók (de esetleg más szerkezetek és műszaki megoldások) a legkisebb költséggel, de azonos hasznossággal pótolhatóak lennének. Az újraépítési költségben a meglévő szerkezetek változatlan újrateremtésének költségeit kell előirányozni, függetlenül azok jelenlegi hasznosulásától. A pótlási és az újraépítési költség együttesen: újra-előállítási költség - általános forgalmi adót nem tartalmazhat)."
  },
  {
    kind: "li",
    text: "3. Avulások számítása (három fő eleme: fizikai romlás, funkcionális-és környezeti avulás)."
  },
  {
    kind: "li",
    text: "4. A felépítmény újra-előállítási költségéből az avulás levonása és a telekértékkel való összegzése eredményezi a költségalapon számított forgalmi értéket."
  },
  {
    kind: "h",
    text: "Maradványértékelés módszere"
  },
  {
    kind: "p",
    text: "Beépítetlen telek értékelésénél az ún. maradványértékeléses módszer is alkalmazható. Ebben az esetben az értékelő megbecsüli egy optimálisan megvalósítható ingatlanfejlesztési elképzelés alapján a teljes fejlesztés (felépítmények + földterület) forgalmi értékét, majd ezt az összeget csökkenti a felépítmények tervezésével, megvalósításával kapcsolatos költségekkel, és az ingatlanfejlesztő elvárható profitjával. A maradványérték nem más, mint a telek értéke. A továbbfejlesztett állapotra vonatkozó érték meghatározása piaci összehasonlítással, vagy a fejlesztett ingatlan jövőbeni hozamaiból kiindulva hozamszámítással határozható meg."
  },
  {
    kind: "p",
    text: "A módszer jelentős bizonytalanságot rejt magában, hiszen a kapott érték attól is függ, hogy az értékelő valóban reális fejlesztést képzel-e el, és megfelelően számítja-e a fejlesztés várható hozamát, költségeit és profitját."
  },
  {
    kind: "p",
    text: "A költség alapú módszeren alapuló érték megállapításánál alkalmazott különleges megkötések:"
  },
  {
    kind: "p",
    text: "A piaci érték meghatározásakor a költségalapú módszer elsősorban ellenőrző számításokra szolgálhat. Kisebb jelentőségű, kiegészítő épületeknél, takart létesítményeknél és mezőgazdasági létesítményeknél alkalmazható önállóan. Épülő létesítmények esetében az eljárás akkor alkalmazható, ha az építés gazdaságossága már egyéb módon bizonyított."
  },
  {
    kind: "p",
    text: "Az értékelés esetében az újraépítési költség csak kivételes alkalmakkor használható, az értékelőnek a pótlási költséget kell alkalmaznia. Az értékelés során csak az átlagos igényszintnek megfelelő kivitelezés pótlási költsége fogadható el."
  },
  {
    kind: "h",
    text: "4.2. Az értékelési szakvélemény tartalmi és formai követelményei"
  },
  {
    kind: "p",
    text: "Az érték-megállapítási szakvélemények tartalmára és formájára vonatkozó, az általános értékelési szabályokon túlmutató különleges szabályok az alábbiak:"
  },
  {
    kind: "h",
    text: "A szakvéleménynek tartalmaznia kell:"
  },
  {
    kind: "li",
    text: "1. a megbízó megnevezését;"
  },
  {
    kind: "li",
    text: "2. az értékelés célját; az értékelő feladatának pontos meghatározását;"
  },
  {
    kind: "li",
    text: "3. az ingatlan azonosítását, az értékelt jog megnevezését;"
  },
  {
    kind: "li",
    text: "4. a vizsgálat folyamatának bemutatását;"
  },
  {
    kind: "li",
    text: "5. az alkalmazott értékelési módszereket és ennek indoklását;"
  },
  {
    kind: "li",
    text: "6. a használt fogalmak értelmezését;"
  },
  {
    kind: "li",
    text: "7. azt az időpontot, amikor az ingatlan értéke azonos az értékelő által javasolttal, továbbá az értékelés készítésének időpontját;"
  },
  {
    kind: "li",
    text: "8. a szakvélemény feletti rendelkezési jogot;"
  },
  {
    kind: "li",
    text: "9. a felhasznált adatok forrásainak megjelölését, dokumentálását;"
  },
  {
    kind: "li",
    text: "10. a helyszíni szemle tényét, időpontját;"
  },
  {
    kind: "li",
    text: "11. az értékelés készítőjének megnevezését, szakmai megfelelésének igazolását;"
  },
  {
    kind: "li",
    text: "12. az értékelő hiteles aláírását a megállapított érték igazolására;"
  },
  {
    kind: "li",
    text: "13. az ingatlan szabatos, ingatlan-nyilvántartás szerinti és természetbeni leírását;"
  },
  {
    kind: "li",
    text: "14. az ingatlanpiaci környezet bemutatását és tényadatokkal történő jellemzését;"
  },
  {
    kind: "li",
    text: "a) az értékelőnek szakvéleményét ki kell egészítenie egy olyan résszel, amelyben az ingatlan piaci, környezeti, jogi és műszaki adottságai alapján hosszú távú előrejelzést tesz az ingatlan piaci árára és annak változási trendjére, eladhatóságára és annak várható időigényére;"
  },
  {
    kind: "li",
    text: "b) az értékelési szakvéleményen a készült dokumentációk összes számát és az adott példány sorszámát fel kell tüntetni. A dokumentációt folyamatos oldalszámozással kell ellátni, és az oldalakat szétválaszthatatlanul kell egybefűzni."
  },
  {
    kind: "li",
    text: "c) a szakvéleményt mellékletekkel kell alátámasztani. Kötelezően csatolandó mellékletek:"
  },
  {
    kind: "li",
    text: "1. az ingatlan hiteles, a fordulónapi állapotot bemutató tulajdoni lapja;"
  },
  {
    kind: "li",
    text: "2. azok a szerződések és egyéb iratok, amelyek lényegesek az ingatlan jogi helyzetének megértéséhez, bizonyításához, ideértve a terhekre vonatkozó iratokat is;"
  },
  {
    kind: "li",
    text: "3. az ingatlant bemutató fotó."
  }
];
