"""Feste redaktionelle Materialien für Klasse 5. Ausführung beim privaten D1-Import."""
import json
from pathlib import Path

def editorial_fixes():
 source=(Path(__file__).resolve().parents[1]/"backend"/"report-prompt-fixes.js").read_text(encoding="utf-8")
 return json.loads(source.split("export const REPORT_PROMPT_FIXES = Object.freeze(",1)[1].split(");",1)[0])
# Titel, Zeitpunkt, Ort, Kern, Folge, ergänzende Beobachtung, offene Frage
EVENTS = [
 ("Sturz neben der Hallentür","Dienstag in der ersten Pause","Eingang zur kleinen Sporthalle","Mika stürzte neben der Tür.","Nele holte die Aufsicht. Sie begleitete Mika ins Sekretariat.","Ein Ball lag an der Wand.","Ob Mika den Ball berührte, sah niemand."),
 ("Lose Stifte am Kiosk","Montag nach der zweiten Stunde","Pausenkiosk","Emils Federmäppchen fiel auf den Boden. Mehrere Stifte rollten über den Weg.","Zwei Kinder sammelten die Stifte auf. Danach war der Weg wieder frei.","Das Mäppchen war blau. Eine genaue Uhrzeit wurde nicht notiert.","Warum das Mäppchen herunterfiel, ist offen."),
 ("Verschobener Staffellauf","Freitag beim Sportfest","Laufbahn","Nach einem Schauer trocknete das Team die Bahn. Der für 11 Uhr geplante Lauf begann um 11.15 Uhr.","Die 5c kam vor der 5a ins Ziel.","Die Startflagge war grün.","Die Laufzeiten stehen nicht im Protokoll."),
 ("Umgefallenes Rad","Mittwoch nach Unterrichtsschluss","Radständer am Tor","Um 13.02 Uhr kippte ein abgestelltes Rad. Um 13.04 Uhr kam der Hausmeister hinzu.","Um 13.06 Uhr stellte er das Rad wieder auf.","Die Klingel war silbern.","Wodurch das Rad kippte, ist unbekannt."),
 ("Missgeschick in der Bücherei","Donnerstag in der Lesestunde","Schulbücherei","Beim Einräumen rutschten drei Bücher aus einem Stapel.","Ira hob die drei Bücher auf und stellte sie ins Regal.","Ein Kind rief: „So ein riesiges Chaos!“","Ob die Bücher beschädigt wurden, geht aus der Notiz nicht hervor."),
 ("Am Ausgang des Schulhofs","Montag in der Hofpause","Westtor","Nora stürzte neben einem abgestellten Roller.","Die Aufsicht ging mit Nora zur Bank.","Eli: „Der Lenker berührte ihre Tasche.“ Kim: „Ich sah zwischen Lenker und Tasche eine Lücke.“","Ob eine Berührung stattfand, bleibt strittig."),
 ("Büchertausch in der Aula","Mittwoch in der großen Pause","Aula","Die AG legte 20 Bücher aus. 12 Bücher wurden mitgenommen.","Seit Donnerstag stehen die übrigen acht Bücher im Leseraum.","Pro Kind konnten mehrere Bücher mitgenommen werden.","Wie viele Kinder Bücher mitnahmen, ist unbekannt."),
 ("Unterbrochene Probe","Dienstag um 9.10 Uhr","Musiksaal","Ein Notenständer kippte während der Probe um. Die Gruppe unterbrach das Stück.","Ravi stellte den Ständer auf. Die Gruppe setzte die Probe fort.","Am Fenster stand ein leerer Stuhl.","Die Ursache des Umkippens ist nicht dokumentiert."),
 ("Sturz an der Sandgrube","Donnerstag im Sportunterricht","Weitsprunggrube","Mila landete nach dem Sprung im Sand und fiel auf die Seite.","Die Lehrerin half Mila aufzustehen und begleitete sie zur Bank.","Skizze: links Anlaufbahn, in der Mitte Sandgrube, rechts neben der Grube eine Bank.","Ob Mila Schmerzen hatte, steht nicht in den Angaben."),
 ("Rucksack im Bus","Freitag nach dem Museumsbesuch","Haltestelle am Museum","Beim Aussteigen blieb ein Rucksack im Bus. Timo bemerkte ihn vom Gehweg aus.","Die Lehrerin sprach den Fahrer an. Er gab den Rucksack zurück.","Der Rucksack hatte zwei Außentaschen.","Wem er gehörte, wurde nicht notiert."),
 ("Wasser im Werkraum","Montag in der dritten Stunde","Werkraum","Ada trug einen Wasserbecher. Beim Abstellen kippte er, das Wasser lief auf den Tisch.","Ben brachte ein Tuch. Ada wischte den Tisch trocken.","Zwei weitere Becher standen am Fenster.","Ob Papier nass wurde, ist nicht dokumentiert."),
 ("An der Garderobe","Mittwoch in der Mittagspause","Garderobe neben der Mensa","Ein Haken löste sich aus der Wand. Die daran hängende Jacke fiel zu Boden.","Jasmin meldete den losen Haken im Sekretariat.","Der Hausmeister erhielt die Meldung erst nach der Pause.","Ob jemand an der Jacke gezogen hatte, ist offen."),
 ("Ausflug in den Schulgarten","Dienstag gegen 10 Uhr","Schulgarten","Beim Abstellen kippte eine Gießkanne. Wasser floss auf den Plattenweg.","Die Klasse nutzte den zweiten Weg. Die Lehrerin stellte ein Hinweisschild auf.","Die Kanne war rot.","Wie viel Wasser auslief, ist unbekannt."),
 ("Sturz bei der Fahrradübung","Freitag in der zweiten Stunde","Übungsplatz neben der Turnhalle","Lin fuhr zwischen zwei Markierungen hindurch und stürzte neben der zweiten Markierung.","Die Lehrkraft unterbrach die Übung und begleitete Lin zum Rand.","Oskar sah die Markierung wackeln. Pia sah den Sturz, hatte die Markierung aber nicht im Blick.","Ob Lins Rad die Markierung berührte, blieb ungeklärt.")
]
# Je Tag zwei kurze Übungen und eine längere Anwendung. Die Schlüssel beziehen sich auf BER-K01–10.
DAYS = [
 ("Wie berichtet man?",[("Wähle den Satz, der eine Beobachtung wiedergibt: A „Mika stürzte neben der Tür.“ B „Das war der aufregendste Moment überhaupt!“ Erkläre kurz.",[1,6]),("Was muss die Klassenleitung über den Ort und die Hilfe erfahren? Nenne beide Angaben.",[2]),("Schreibe der abwesenden Klassenleitung einen kurzen Bericht. Sie braucht Ort, Zeitpunkt, Hergang und Hilfe.",[2,3,4,6])]),
 ("Die richtigen W-Fragen",[("Beantworte Wer, Wo und Wann mit den Angaben der Notiz.",[2]),("Kannst du die genaue Uhrzeit nennen? Gib die genaueste Zeitangabe wieder, die belegt ist.",[3]),("Berichte dem Hausmeister, was am Kiosk geschah und wie der Weg wieder frei wurde. Lass offene Fragen offen.",[2,3,5])]),
 ("Wichtiges auswählen",[("Welche Angabe über die Flagge kannst du für einen Ergebnisbericht weglassen? Warum?",[1,2]),("Erkläre die Verspätung. Unterscheide den geplanten vom tatsächlichen Start.",[3,4]),("Schreibe für die Sportseite der Schule: Was änderte sich am Start, warum und wer gewann? Beginne gern mit dem Ergebnis.",[1,2,4,5])]),
 ("Eine Zeitlinie bauen",[("Ordne diese drei Schritte mit Uhrzeiten: aufstellen, kippen, hinzukommen.",[4]),("Ersetze „Das Rad kippte, weil der Hausmeister kam“ durch einen Satz mit der richtigen zeitlichen Beziehung.",[3,4]),("Rekonstruiere den Vorfall für das Schulbüro. Zeige, was zu welchem Zeitpunkt geschah.",[2,3,4,8])]),
 ("Sachlich formulieren",[("Welche Worte in „So ein riesiges Chaos!“ bewerten das Ereignis? Nenne sie.",[6]),("Formuliere statt „Ein Bücherberg krachte spektakulär herunter“ einen belegbaren Satz.",[3,6]),("Schreibe für die nächste Büchereiaufsicht einen nüchternen Bericht. Nutze genaue Tätigkeitswörter.",[2,3,6,8])]),
 ("Wer hat was gesehen?",[("Was ist über Noras Sturz sicher? Was ist strittig?",[3]),("Gib Elis und Kims Beobachtung in eigenen Worten wieder. Nenne die Namen.",[7]),("Berichte der Aufsicht. Trenne den gemeinsamen Kern, die beiden Aussagen und die bekannte Folge.",[2,3,4,7])]),
 ("Vergangenheit und Gegenwart",[("Setze in die Vergangenheit: „Die AG legt 20 Bücher aus.“",[8]),("Schreibe einen Satz, der heute noch gilt: Wo sind die übrigen Bücher seit Donnerstag?",[8]),("Berichte über die Tauschaktion und den heutigen Standort der übrigen Bücher. Achte auf die Zeitformen und darauf, was gezählt wurde.",[2,3,7,8])]),
 ("Einen Einstieg finden",[("Welche vier Informationen braucht ein abwesendes Orchestermitglied zuerst? Notiere sie.",[1,2]),("Ersetze „Etwas Aufregendes ist passiert“ durch einen genauen ersten Satz.",[2,6]),("Schreibe einen kurzen Beitrag für das Probenheft. Gib dem Leser zuerst Orientierung und schildere anschließend, wie die Probe weiterging.",[1,2,5,6])]),
 ("Den Hergang zeigen",[("Wo liegen Anlaufbahn, Grube und Bank laut Skizze? Beschreibe ihre Lage.",[2]),("Setze Landung, Hilfe und Sturz in die belegte Reihenfolge.",[4]),("Schreibe für die Sportlehrkraft, wo Mila landete, wie es zum Abschluss des Sprungs kam und wie ihr geholfen wurde.",[2,3,4,5])]),
 ("Folgen festhalten",[("Nenne die beiden Handlungen, durch die der Rucksack zurückkam.",[4]),("Warum passt der Schlusssatz „Zum Glück gehörte er Timo“ nicht zur Notiz?",[3]),("Verfasse für das Ausflugsheft einen Bericht. Schließe mit der tatsächlich bekannten Folge.",[2,3,4,5])]),
 ("Sätze verbinden",[("Wer brachte das Tuch, wer wischte? Gib beide Namen an.",[2,8]),("Verbinde „Ben brachte ein Tuch. Ada wischte den Tisch trocken.“ Alle Handelnden sollen eindeutig bleiben.",[8,9]),("Berichte über das Missgeschick im Werkraum. Zeige, welche Schritte aufeinander folgten, und prüfe alle Pronomen.",[2,4,8,9])]),
 ("Einen falschen Bericht verbessern",[("Prüfe den Satz „Jasmin riss den Haken absichtlich ab“. Welche Behauptung ist unbelegt?",[3]),("Verbessere „Der Hausmeister sah den Haken fallen“. Wer erhielt erst später eine Meldung?",[3,7]),("Überarbeite den Entwurf: „Jasmin riss den Haken ab. Der Hausmeister sah alles. Die Jacke war kaputt.“ Ersetze die falschen Angaben durch einen vollständigen Bericht aus der Notiz.",[2,3,5,10])]),
 ("Von Notizen zum Text",[("Notiere vier passende Stichpunkte für deinen Bericht zum Schulgarten.",[2,5]),("Welche Angabe zur Wassermenge bleibt offen? Schreibe einen Satz, der ohne Schätzung auskommt.",[3]),("Schreibe für eine Parallelklasse einen zusammenhängenden Bericht. Verwende Ort und Zeit, den Vorfall und die beiden bekannten Folgen.",[1,2,3,4,5,8])]),
 ("Dein vollständiger Unfallbericht",[("Notiere den sicheren Hergang und die offene Frage in zwei getrennten Zeilen.",[2,3]),("Erkläre, was Oskar beobachtete und was Pia nicht sehen konnte.",[3,7]),("Schreibe der abwesenden Klassenleitung einen vollständigen Unfallbericht. Sie soll Ort, Zeit, den Ablauf, die Aussagen und die Hilfe nachvollziehen können.",[1,2,3,4,5,6,7,8,9])])
]
COURSES=[
 ('W-Fragen und Auswahl',2,['Nenne Ort und ungefähre oder genaue Zeit.','Wer ist beteiligt und was geschah?','Wähle zwei Angaben, die eine abwesende Person braucht. Begründe die Auswahl.','Entscheide, welche Frage die Notiz offenlässt, und erkläre die Grenze.','Schreibe eine Kurzmeldung mit dem belegten Ereigniskern und der Folge.']),
 ('Zeitliche Reihenfolge',4,['Nenne das Ereignis vor der Hilfe oder dem Ergebnis.','Ordne zwei aufeinanderfolgende Schritte.','Verbinde Ereignis und Ergebnis mit einem passenden Zeitwort.','Stelle den letzten Schritt zuerst dar und mache die frühere Handlung zeitlich klar.','Schreibe einen gut verständlichen Ablauf und unterscheide dabei Zeitfolge und mögliche Ursache.']),
 ('Sachlich schreiben',6,['Ersetze „Das war irre!“ durch eine konkrete Beobachtung aus dem Material.','Wähle ein treffendes Verb und schreibe einen sachlichen Satz damit.','Formuliere zwei sachliche Sätze ohne unterstellte Gefühle.','Eine Überschrift lautet „Unglaubliches Drama!“. Ersetze sie und begründe deine Wortwahl.','Schreibe einen kurzen sachlichen Beitrag für die Klassenleitung, der ohne Übertreibung auskommt.']),
 ('Aufbau eines Berichts',5,['Schreibe einen Einstieg mit Ort und Ereignis.','Notiere einen passenden Schlusssatz.','Ordne drei Stichpunkte in Rahmen, Hergang und Folge.','Beginne mit dem Ergebnis und ordne die Vorgeschichte nachvollziehbar ein.','Schreibe einen kurzen Bericht mit einem einordnenden Anfang und belegtem Abschluss.']),
 ('Zeitformen',8,['Formuliere das zentrale Ereignis in einem Satz im Präteritum.','Formuliere die bekannte Folge in der Vergangenheit.','Stelle zwei Schritte in der richtigen zeitlichen Beziehung dar.','Schreibe zwei verbundene Sätze und erkläre, welcher Schritt zuerst geschah.','Verfasse eine kurze Rückschau. Markiere durch Zeitformen oder Zeitangaben die zeitliche Lage.']),
 ('Tatsachen und Vermutungen',3,['Nenne eine Tatsache, die die Notiz belegt.','Finde die ausdrücklich offene Frage.','Stelle einen gesicherten und einen offenen Punkt nebeneinander.','Erkläre einem Kind, warum eine mögliche Ursache noch keinen Beweis darstellt. Beziehe dich auf die Notiz.','Schreibe eine sachlich verlässliche Meldung. Zeige, wo die verfügbare Information endet.']),
 ('Sätze verbinden',8,['Nenne zwei Handelnde oder Dinge aus der Notiz und bilde einen verständlichen Satz.','Verbinde zwei Angaben mit einer passenden Konjunktion.','Formuliere Hergang und Folge so, dass die Bezüge eindeutig sind.','Schreibe zwei verständliche Sätze mit unterschiedlichem Satzanfang. Erhalte die Zeitfolge.','Verdichte die Notiz zu einem zusammenhängenden Absatz. Erhalte die Handelnden und alle wichtigen Bezüge.']),
 ('Richtig schreiben',9,['Schreibe einen vollständigen Satz zum Ereignis. Prüfe Großschreibung und Punkt.','Schreibe zwei Hauptsätze zum Vorfall und markiere ihre Grenzen korrekt.','Schreibe einen Satz zum Vorfall mit einem Nebensatz. Setze das Komma.','Gib eine Beobachtung in einem Satz mit „dass“ wieder. Prüfe Wortform und Zeichensetzung.','Verfasse einen kurzen Absatz über das Ereignis und prüfe Satzgrenzen, Großschreibung und Verbformen.'])
]
def materials(event,i):
 title,when,where,core,end,extra,unknown=event
 if i==4:
  return [f'Ort und Zeit: {where}, {when}.', 'Ira erzählt: „Als wir einräumten, rutschten drei Bücher aus dem Stapel. So ein riesiges Chaos! Ich hob die Bücher auf und stellte sie ins Regal.“',unknown]
 if i==3:
  return [f'Ort und Tag: {when}, {where}.','Ereignisprotokoll · Zeit | Beobachtung\n13.04 | Hausmeister kam hinzu\n13.06 | Hausmeister stellte das Rad auf\n13.02 | abgestelltes Rad kippte', extra+' '+unknown]
 return [f'Ort und Zeit: {where}, {when}.',core+' '+end,extra+' '+unknown]
def grade5bank(*, original=False):
 tasks=[]
 for d,(label,parts) in enumerate(DAYS):
  ev=EVENTS[d]
  for slot,(prompt,ids) in enumerate(parts):
   tasks.append(dict(id=f'd{d+1:02}-{slot+1}',event=f'e{d+1:02}',kind='regular',day=d,slot=slot,title=label,topic=ev[0],prompt=prompt,materials=materials(ev,d),ids=ids,minutes=[3,4,13][slot]))
 for c,(label,skill,levels) in enumerate(COURSES):
  for level,prompt in enumerate(levels,1):
   for j in range(4):
    i=(c+3*(level-1)+j)%len(EVENTS);ev=EVENTS[i]
    tasks.append(dict(id=f'c{c+1}-l{level}-{j+1}',event=f'e{i+1:02}',kind='camp',course=c+1,level=level,slot=j,title=label,topic=ev[0],prompt=prompt,materials=materials(ev,i),ids=[skill],minutes=4))
 if not original:
  fixes=editorial_fixes()
  for task in tasks:
   task['prompt']=fixes.get(task['prompt'],task['prompt'])
 return tasks
