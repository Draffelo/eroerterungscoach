 // Editorial fixes: only exact old prompts; preserve task identity and all materials.
export const REPORT_PROMPT_FIXES = Object.freeze({
  "Ersetze „Das war irre!“ durch eine konkrete Beobachtung aus dem Material.": "Stell dir vor, jemand sagt über das Ereignis: „Das war irre!“ Schreibe stattdessen einen sachlichen Satz. Nutze eine Information aus der Angabe.",
  "Ordne drei Stichpunkte in Rahmen, Hergang und Folge.": "Suche drei passende Informationen aus der Angabe. Schreibe je einen Stichpunkt zu Ort und Zeit, zum Ablauf und zum Ergebnis.",
  "Eine Überschrift lautet „Unglaubliches Drama!“. Ersetze sie und begründe deine Wortwahl.": "Stell dir vor, jemand gibt dem Ereignis die Überschrift „Unglaubliches Drama!“. Schreibe eine sachliche Überschrift und erkläre kurz deine Wortwahl.",
  "Schreibe für die Sportseite der Schule: Was änderte sich am Start, warum und wer gewann? Beginne gern mit dem Ergebnis.": "Schreibe für die Sportseite der Schule. Berichte über den geplanten und tatsächlichen Start, das Trocknen der Bahn und die bekannte Reihenfolge im Ziel. Beginne gern mit dem Ergebnis.",
  "Erkläre die Verspätung. Unterscheide den geplanten vom tatsächlichen Start.": "Wann sollte der Lauf beginnen? Wann begann er tatsächlich? Beschreibe auch, was vor dem Start geschah.",
  "Ersetze „Das Rad kippte, weil der Hausmeister kam“ durch einen Satz mit der richtigen zeitlichen Beziehung.": "In einem falschen Entwurf steht: „Das Rad kippte, weil der Hausmeister kam.“ Schreibe stattdessen einen Satz, der die richtige Reihenfolge der beiden Ereignisse zeigt.",
  "Formuliere statt „Ein Bücherberg krachte spektakulär herunter“ einen belegbaren Satz.": "In einem Entwurf steht: „Ein Bücherberg krachte spektakulär herunter.“ Schreibe stattdessen einen sachlichen Satz mit den Informationen aus Iras Aussage.",
  "Ersetze „Etwas Aufregendes ist passiert“ durch einen genauen ersten Satz.": "Ein Entwurf beginnt mit „Etwas Aufregendes ist passiert“. Schreibe einen genauen ersten Satz zur unterbrochenen Probe.",
  "Welche vier Informationen braucht ein abwesendes Orchestermitglied zuerst? Notiere sie.": "Notiere für ein abwesendes Orchestermitglied vier wichtige Angaben: Tag oder Uhrzeit, Ort, Ereignis und was danach geschah.",
  "Was muss die Klassenleitung über den Ort und die Hilfe erfahren? Nenne beide Angaben.": "Wo stürzte Mika? Welche Hilfe wird in der Angabe sicher genannt? Schreibe beide Informationen auf. Wenn nicht klar ist, wer Mika begleitete, lass diese Person offen.",
  "Schreibe der abwesenden Klassenleitung einen kurzen Bericht. Sie braucht Ort, Zeitpunkt, Hergang und Hilfe.": "Schreibe der abwesenden Klassenleitung einen kurzen Bericht über Mikas Sturz. Nenne Ort, Zeitpunkt, Ablauf und die bekannte Hilfe. Schreibe nicht als Tatsache, was in der Angabe unklar bleibt.",
  "Nenne das Ereignis vor der Hilfe oder dem Ergebnis.": "Lies die Angabe. Nenne, was zuerst geschah, bevor jemand half oder das Ereignis endete.",
  "Ordne zwei aufeinanderfolgende Schritte.": "Wähle zwei Handlungen aus der Angabe. Schreibe sie in der Reihenfolge auf, in der sie geschahen.",
  "Wähle einen passenden Anfang.": "Schreibe einen passenden ersten Satz über das Ereignis. Nutze Ort, Zeit oder das wichtigste Geschehen aus der Angabe.",
  "Eine Freundin nennt zuerst die Folge und hält sie für die Ursache. Stelle die Zeitfolge richtig dar.": "Wähle aus der Angabe zwei Ereignisse, die nacheinander geschahen. Schreibe auf, was zuerst und was danach geschah. Behaupte keine Ursache, die du nicht sicher kennst.",
  "Ersetze diese ungenaue Meldung durch einen belegten Satz.": "Ein Entwurf lautet: „Irgendwer tat irgendwas.“ Schreibe stattdessen einen genauen Satz mit einer Information aus der Angabe.",
  "Finde eine Stelle, an der der Satz „Irgendwer tat irgendwas“ zu ungenau ist.": "Lies den Beispielsatz: „Irgendwer tat irgendwas.“ Erkläre, welche Information über die Person oder ihre Handlung fehlt.",
  "Ersetze „Das war ein riesiges Drama“ durch einen sachlichen Satz.": "Stell dir vor, jemand sagt: „Das war ein riesiges Drama.“ Schreibe stattdessen einen sachlichen Satz mit einer Information aus der Angabe.",
  "Verbessere „Etwas geschah an der Schule“ durch einen genauen Satz.": "Ein Entwurf lautet: „Etwas geschah an der Schule.“ Schreibe stattdessen einen genauen Satz über das Ereignis in der Angabe.",
  "Verbessere den Schluss „Das war alles sehr toll“ anhand der bekannten Folge.": "Ein Entwurf endet mit „Das war alles sehr toll“. Schreibe stattdessen einen sachlichen Schlusssatz über die bekannte Folge.",
  "Verbessere „Jeder wusste von Anfang an alles“. Was lässt die Quelle offen?": "Ein Entwurf behauptet: „Jeder wusste von Anfang an alles.“ Welche Information bleibt in der Angabe tatsächlich offen? Schreibe einen Satz darüber.",
  "Ersetze den unklaren Satz „Dann machte er das“ durch eine genaue Beschreibung aus der Notiz.": "Ein Beispielsatz lautet: „Dann machte er das.“ Wähle eine Handlung aus der Angabe und schreibe genau, wer was tat.",
  "Wer braucht diese Nachricht und wozu?": "Stell dir vor, du berichtest dem Schulbüro über das Ereignis. Warum braucht das Schulbüro diese Nachricht?",
  "Markiere zwei wesentliche Angaben.": "Schreibe zwei wichtige Informationen aus der Angabe auf.",
  "Prüfe „das war am schulgebäude“ auf Großschreibung. Schreibe den Satz richtig.": "Hier ist ein Beispielsatz mit Fehlern: „das war am schulgebäude.“ Schreibe ihn mit richtiger Großschreibung ab."
});
export function clarifyReportTask(task){
 if(!task||typeof task.prompt!=='string')return task;
 const direct=REPORT_PROMPT_FIXES[task.prompt];
 const suffix=' Erkläre kurz an einer Textstelle, wie du entschieden hast.';
 const extended=task.prompt.endsWith(suffix)?REPORT_PROMPT_FIXES[task.prompt.slice(0,-suffix.length)]:null;
 return direct||extended?{...task,prompt:direct||extended+suffix}:task;
}
