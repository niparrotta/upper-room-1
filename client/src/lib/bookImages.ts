import bibleSunrise from "@assets/bible-sunrise.jpg";
import bibleGarden from "@assets/bible-garden.jpg";
import bibleWater from "@assets/bible-water.jpg";
import bibleMountain from "@assets/bible-mountain.jpg";
import bibleCity from "@assets/bible-city.jpg";
import bibleScroll from "@assets/bible-scroll.jpg";
import bibleField from "@assets/bible-field.jpg";
import bibleStars from "@assets/bible-stars.jpg";
import genesisArt from "@assets/Genesis_1774285573630.jpg";
import exodusArt from "@assets/Exodus_1774288064330.jpg";
import leviticusArt from "@assets/Leviticus_1774288140161.jpg";
import numbersArt from "@assets/Numbers_1774288258359.jpg";
import deuteronomyArt from "@assets/Deuteronomy_1774288305697.jpg";
import joshuaArt from "@assets/Joshua_1774289110454.jpg";
import judgesArt from "@assets/Judges_1774289190390.jpg";
import ruthArt from "@assets/Ruth_1774289385044.jpg";
import oneSamuelArt from "@assets/1_Samuel_1774289485643.jpg";
import twoSamuelArt from "@assets/2_Samuel_1774289636633.jpg";
import oneKingsArt from "@assets/1_Kings_1774289789758.jpg";
import twoKingsArt from "@assets/2_Kings_1774289806783.jpg";
import oneChroniclesArt from "@assets/1_Cronicles_1774289961971.jpg";
import twoChroniclesArt from "@assets/2_Cronicles_1774290049757.jpg";
import ezraArt from "@assets/Ezra_1774290129755.jpg";
import nehemiahArt from "@assets/Nehemiah_1774290269864.jpg";
import estherArt from "@assets/Esther_1774290378535.jpg";
import jobArt from "@assets/Job_1774290509244.jpg";
import psalmsArt from "@assets/Pslams_1774290611460.jpg";
import proverbsArt from "@assets/Proverbs_1774290752595.jpg";
import ecclesiastesArt from "@assets/Ecclesiastes_1774290845075.jpg";
import songOfSolomonArt from "@assets/Song_of_Solomon_1774290997491.jpg";
import isaiahArt from "@assets/Isaiah_1774291076654.jpg";
import jeremiahArt from "@assets/Jeremiah_1774291136079.jpg";
import lamentationsArt from "@assets/Lamentations_1774291290363.jpg";
import ezekielArt from "@assets/Ezeikel_1774291413832.jpg";
import danielArt from "@assets/Daniel_1774291510561.jpg";
import hoseaArt from "@assets/Hosea_1774291561719.jpg";
import joelArt from "@assets/Joel_1774291733802.jpg";
import amosArt from "@assets/Amos_1774291826761.jpg";
import obadiahArt from "@assets/Obediah_1774291884430.jpg";
import jonahArt from "@assets/Jonah_1774291965635.jpg";
import micahArt from "@assets/Micah_1774292035288.jpg";
import nahumArt from "@assets/Nahum_1774292147043.jpg";
import habakkukArt from "@assets/Nabakkuk_1774292234994.jpg";
import zephaniahArt from "@assets/Zephaniah_1774292307438.jpg";
import haggaiArt from "@assets/Haggai_1774292424859.jpg";
import zechariahArt from "@assets/Zechariah_1774292481844.jpg";
import malachiArt from "@assets/Malachi_1774292544534.jpg";
import matthewArt from "@assets/Matthew_1774296010970.jpg";
import markArt from "@assets/Mark_1774296074184.jpg";
import lukeArt from "@assets/Luke_1774296129564.jpg";
import johnArt from "@assets/John_1774296169462.jpg";
import actsArt from "@assets/Acts_1774296213916.jpg";
import romansArt from "@assets/Romans_1774296285039.jpg";
import firstCorinthiansArt from "@assets/1_Corinthians_1774296371495.jpg";
import secondCorinthiansArt from "@assets/2_Corinthians_1774296436677.jpg";
import galatiansArt from "@assets/Galatians_1774296558398.jpg";
import ephesiansArt from "@assets/Ephsians_1774296641571.jpg";
import philippiansArt from "@assets/Philippians_1774296673942.jpg";
import colossiansArt from "@assets/Colossians_1774296721704.jpg";
import thessaloniansArt from "@assets/Thessalonians_1774296940260.jpg";
import timothyArt from "@assets/Timothy_1774296994670.jpg";
import titusArt from "@assets/Titus_1774297045977.jpg";
import philemonArt from "@assets/Philemon_1774297161484.jpg";
import hebrewsArt from "@assets/Hebrews_1774297230610.jpg";
import jamesArt from "@assets/James__1774297385470.jpg";
import peterArt from "@assets/Peter_1774297489783.jpg";
import johnEpistlesArt from "@assets/1-3_John_1774297622231.jpg";
import judeArt from "@assets/Jude_1774297890986.jpg";
import revelationArt from "@assets/Revelation_1774297936602.jpg";

const bookImageMap: Record<string, string> = {
  "Genesis": genesisArt,
  "Exodus": exodusArt,
  "Leviticus": leviticusArt,
  "Numbers": numbersArt,
  "Deuteronomy": deuteronomyArt,
  "Joshua": joshuaArt,
  "Judges": judgesArt,
  "Ruth": ruthArt,
  "1 Samuel": oneSamuelArt,
  "2 Samuel": twoSamuelArt,
  "1 Kings": oneKingsArt,
  "2 Kings": twoKingsArt,
  "1 Chronicles": oneChroniclesArt,
  "2 Chronicles": twoChroniclesArt,
  "Ezra": ezraArt,
  "Nehemiah": nehemiahArt,
  "Esther": estherArt,
  "Job": jobArt,
  "Psalms": psalmsArt,
  "Proverbs": proverbsArt,
  "Ecclesiastes": ecclesiastesArt,
  "Song of Solomon": songOfSolomonArt,
  "Isaiah": isaiahArt,
  "Jeremiah": jeremiahArt,
  "Lamentations": lamentationsArt,
  "Ezekiel": ezekielArt,
  "Daniel": danielArt,
  "Hosea": hoseaArt,
  "Joel": joelArt,
  "Amos": amosArt,
  "Obadiah": obadiahArt,
  "Jonah": jonahArt,
  "Micah": micahArt,
  "Nahum": nahumArt,
  "Habakkuk": habakkukArt,
  "Zephaniah": zephaniahArt,
  "Haggai": haggaiArt,
  "Zechariah": zechariahArt,
  "Malachi": malachiArt,
  "Matthew": matthewArt,
  "Mark": markArt,
  "Luke": lukeArt,
  "John": johnArt,
  "Acts": actsArt,
  "Romans": romansArt,
  "1 Corinthians": firstCorinthiansArt,
  "2 Corinthians": secondCorinthiansArt,
  "Galatians": galatiansArt,
  "Ephesians": ephesiansArt,
  "Philippians": philippiansArt,
  "Colossians": colossiansArt,
  "1 Thessalonians": thessaloniansArt,
  "2 Thessalonians": thessaloniansArt,
  "1 Timothy": timothyArt,
  "2 Timothy": timothyArt,
  "Titus": titusArt,
  "Philemon": philemonArt,
  "Hebrews": hebrewsArt,
  "James": jamesArt,
  "1 Peter": peterArt,
  "2 Peter": peterArt,
  "1 John": johnEpistlesArt,
  "2 John": johnEpistlesArt,
  "3 John": johnEpistlesArt,
  "Jude": judeArt,
  "Revelation": revelationArt,
};

const bookImagePositionMap: Record<string, string> = {
  "Leviticus": "center 65%",
};

export function getBookImage(bookName: string): string {
  return bookImageMap[bookName] || bibleScroll;
}

export function getBookImagePosition(bookName: string): string {
  return bookImagePositionMap[bookName] || "center center";
}
