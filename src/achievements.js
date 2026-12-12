/**
 * Achievements. kind says what is measured (see achValue in rewards.js), at is the goal.
 * The chest achievements keep their old ids (a1 ... a1000) so earned times from older versions stay.
 */
const A = (id, kind, at, xp, cs, en, dcs, den) => ({ id, kind, at, xp, cs, en, dcs, den });
export const ACHIEVEMENTS = [
  A("a1", "chests", 1, 100, "První kořist", "First Loot", "Otevři 1 chestku", "Open 1 chest"),
  A("a10", "chests", 10, 250, "Průzkumník", "Explorer", "Otevři 10 chestek", "Open 10 chests"),
  A("a25", "chests", 25, 500, "Sběrač", "Collector", "Otevři 25 chestek", "Open 25 chests"),
  A("a50", "chests", 50, 1000, "Lovec pokladů", "Treasure Hunter", "Otevři 50 chestek", "Open 50 chests"),
  A("a100", "chests", 100, 2000, "Stovkař", "Centurion", "Otevři 100 chestek", "Open 100 chests"),
  A("a250", "chests", 250, 4000, "Loot Master", "Loot Master", "Otevři 250 chestek", "Open 250 chests"),
  A("a500", "chests", 500, 7500, "Legenda ostrova", "Island Legend", "Otevři 500 chestek", "Open 500 chests"),
  A("a1000", "chests", 1000, 15000, "Král chestek", "Chest King", "Otevři 1 000 chestek", "Open 1,000 chests"),
  A("a2000", "chests", 2000, 25000, "Chestkový magnát", "Chest Tycoon", "Otevři 2 000 chestek", "Open 2,000 chests"),
  A("a5000", "chests", 5000, 50000, "Nesmrtelný lovec", "Immortal Hunter", "Otevři 5 000 chestek", "Open 5,000 chests"),
  A("g1", "games", 1, 100, "První hra", "First Match", "Ulož 1 hru", "Save 1 game"),
  A("g10", "games", 10, 500, "Pravidelný hráč", "Regular", "Ulož 10 her", "Save 10 games"),
  A("g50", "games", 50, 2000, "Veterán", "Veteran", "Ulož 50 her", "Save 50 games"),
  A("g100", "games", 100, 5000, "Stovka her", "Hundred Matches", "Ulož 100 her", "Save 100 games"),
  A("b10", "best", 10, 500, "Lootovací stroj", "Loot Machine", "10 chestek v jedné hře", "10 chests in one game"),
  A("b15", "best", 15, 1500, "Bez slitování", "No Mercy", "15 chestek v jedné hře", "15 chests in one game"),
  A("b25", "best", 25, 4000, "Vybílená mapa", "Map Cleaner", "25 chestek v jedné hře", "25 chests in one game"),
  A("b40", "best", 40, 10000, "Nic nezůstalo", "Nothing Left", "40 chestek v jedné hře", "40 chests in one game"),
  A("y100", "day", 100, 3000, "Maratonec", "Marathon", "100 chestek za jeden den", "100 chests in one day"),
  A("y200", "day", 200, 8000, "Celodenní lov", "All-Day Hunt", "200 chestek za jeden den", "200 chests in one day"),
  A("p7", "days", 7, 1000, "Stálý host", "Regular Guest", "Hraj 7 různých dní", "Play on 7 different days"),
  A("p30", "days", 30, 5000, "Měsíc na ostrově", "Island Month", "Hraj 30 různých dní", "Play on 30 different days"),
  A("t1", "treasures", 1, 300, "První poklad", "First Treasure", "Zapiš 1 poklad", "Log 1 treasure"),
  A("t10", "treasures", 10, 1500, "Sběratel pokladů", "Treasure Collector", "Zapiš 10 pokladů", "Log 10 treasures"),
  A("t25", "treasures", 25, 4000, "Pokladník", "Treasurer", "Zapiš 25 pokladů", "Log 25 treasures"),
  A("z5", "gizmo", 5, 800, "Gizmo mechanik", "Gizmo Mechanic", "Najdi 5 gizem", "Find 5 gizmos"),
  A("z20", "gizmo", 20, 3000, "Gizmo mág", "Gizmo Wizard", "Najdi 20 gizem", "Find 20 gizmos"),
  A("r1", "rare", 1, 5000, "Vzácný úlovek", "Rare Catch", "Zlatý outfit, token nebo vozidlo", "Gold outfit, token or vehicle"),
  A("f1", "full", 1, 8000, "Kompletní kolekce", "Full Set", "Všech 5 z jedné kategorie", "All 5 of one category"),
];
