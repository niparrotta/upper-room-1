export interface EncouragingVerse {
  book: string;
  chapter: number;
  verse: string;
  reference: string;
  text: {
    en: string;
    es: string;
    it: string;
  };
}

export const ENCOURAGING_VERSES: Record<string, EncouragingVerse[]> = {
  "Genesis": [
    { book: "Genesis", chapter: 1, verse: "31", reference: "Genesis 1:31", text: { en: "And God saw every thing that he had made, and, behold, it was very good.", es: "Y vio Dios todo lo que había hecho, y he aquí que era bueno en gran manera.", it: "E Dio vide tutto quello che aveva fatto, ed ecco, era molto buono." } },
    { book: "Genesis", chapter: 2, verse: "3", reference: "Genesis 2:3", text: { en: "And God blessed the seventh day, and sanctified it.", es: "Y bendijo Dios el día séptimo y lo santificó.", it: "E Dio benedisse il settimo giorno e lo santificò." } },
    { book: "Genesis", chapter: 3, verse: "15", reference: "Genesis 3:15", text: { en: "And I will put enmity between thee and the woman, and between thy seed and her seed.", es: "Y pondré enemistad entre ti y la mujer, y entre tu simiente y la simiente suya.", it: "E io porrò inimicizia fra te e la donna, e fra la tua progenie e la progenie di lei." } },
    { book: "Genesis", chapter: 12, verse: "2", reference: "Genesis 12:2", text: { en: "And I will make of thee a great nation, and I will bless thee, and make thy name great; and thou shalt be a blessing.", es: "Y haré de ti una nación grande, y te bendeciré, y engrandeceré tu nombre, y serás bendición.", it: "Io farò di te una grande nazione, ti benedirò e renderò grande il tuo nome e tu sarai fonte di benedizione." } },
    { book: "Genesis", chapter: 15, verse: "1", reference: "Genesis 15:1", text: { en: "Fear not, Abram: I am thy shield, and thy exceeding great reward.", es: "No temas, Abram; yo soy tu escudo, y tu galardón será sobremanera grande.", it: "Non temere, Abramo, io sono il tuo scudo; la tua ricompensa sarà molto grande." } },
    { book: "Genesis", chapter: 18, verse: "14", reference: "Genesis 18:14", text: { en: "Is any thing too hard for the LORD?", es: "¿Hay algo que sea difícil para el Señor?", it: "Vi è forse qualcosa che sia troppo difficile per il Signore?" } },
    { book: "Genesis", chapter: 22, verse: "14", reference: "Genesis 22:14", text: { en: "In the mount of the LORD it shall be seen (Jehovah Jireh - The Lord Will Provide).", es: "En el monte del Señor será provisto (Jehová Jireh - El Señor Proveerá).", it: "Sul monte del Signore sarà provveduto (Yahweh Yireh - Il Signore Provvederà)." } },
    { book: "Genesis", chapter: 26, verse: "24", reference: "Genesis 26:24", text: { en: "Fear not, for I am with thee, and will bless thee.", es: "No temas, porque yo estoy contigo, y te bendeciré.", it: "Non temere, perché io sono con te e ti benedirò." } },
    { book: "Genesis", chapter: 28, verse: "15", reference: "Genesis 28:15", text: { en: "Behold, I am with thee, and will keep thee in all places whither thou goest.", es: "He aquí, yo estoy contigo, y te guardaré por dondequiera que fueres.", it: "Ecco, io sono con te e ti proteggerò dovunque tu andrai." } },
    { book: "Genesis", chapter: 39, verse: "2", reference: "Genesis 39:2", text: { en: "And the LORD was with Joseph, and he was a prosperous man.", es: "Mas el Señor estaba con José, y fue varón próspero.", it: "Il Signore fu con Giuseppe, ed egli fu un uomo prosperoso." } },
    { book: "Genesis", chapter: 50, verse: "20", reference: "Genesis 50:20", text: { en: "But as for you, ye thought evil against me; but God meant it unto good.", es: "Vosotros pensasteis mal contra mí, mas Dios lo encaminó a bien.", it: "Voi avevate pensato del male contro di me, ma Dio ha pensato di volgerlo in bene." } }
  ],
  "Exodus": [
    { book: "Exodus", chapter: 3, verse: "14", reference: "Exodus 3:14", text: { en: "And God said unto Moses, I AM THAT I AM.", es: "Y respondió Dios a Moisés: YO SOY EL QUE SOY.", it: "Dio disse a Mosè: IO SONO COLUI CHE SONO." } },
    { book: "Exodus", chapter: 14, verse: "14", reference: "Exodus 14:14", text: { en: "The LORD shall fight for you, and ye shall hold your peace.", es: "El Señor peleará por vosotros, y vosotros estaréis tranquilos.", it: "Il Signore combatterà per voi, e voi ve ne starete tranquilli." } },
    { book: "Exodus", chapter: 15, verse: "2", reference: "Exodus 15:2", text: { en: "The LORD is my strength and song, and he is become my salvation.", es: "El Señor es mi fortaleza y mi cántico, y ha sido mi salvación.", it: "Il Signore è la mia forza e il mio cantico; egli è stato la mia salvezza." } },
    { book: "Exodus", chapter: 33, verse: "14", reference: "Exodus 33:14", text: { en: "My presence shall go with thee, and I will give thee rest.", es: "Mi presencia irá contigo, y te daré descanso.", it: "La mia presenza andrà con te e io ti darò riposo." } }
  ],
  "Leviticus": [
    { book: "Leviticus", chapter: 19, verse: "18", reference: "Leviticus 19:18", text: { en: "Thou shalt love thy neighbour as thyself: I am the LORD.", es: "Amarás a tu prójimo como a ti mismo. Yo soy el Señor.", it: "Amerai il tuo prossimo come te stesso. Io sono il Signore." } }
  ],
  "Numbers": [
    { book: "Numbers", chapter: 6, verse: "24-26", reference: "Numbers 6:24-26", text: { en: "The LORD bless thee, and keep thee: The LORD make his face shine upon thee, and be gracious unto thee: The LORD lift up his countenance upon thee, and give thee peace.", es: "El Señor te bendiga, y te guarde: El Señor haga resplandecer su rostro sobre ti, y tenga de ti misericordia: El Señor alce sobre ti su rostro, y ponga en ti paz.", it: "Il Signore ti benedica e ti protegga: Il Signore faccia risplendere il suo volto su di te e ti sia propizio: Il Signore rivolga verso di te il suo volto e ti dia la pace." } },
    { book: "Numbers", chapter: 23, verse: "19", reference: "Numbers 23:19", text: { en: "God is not a man, that he should lie; neither the son of man, that he should repent.", es: "Dios no es hombre, para que mienta, ni hijo de hombre para que se arrepienta.", it: "Dio non è un uomo, perché possa mentire, né un figlio d'uomo, perché debba pentirsi." } }
  ],
  "Deuteronomy": [
    { book: "Deuteronomy", chapter: 6, verse: "5", reference: "Deuteronomy 6:5", text: { en: "And thou shalt love the LORD thy God with all thine heart, and with all thy soul, and with all thy might.", es: "Y amarás al Señor tu Dios de todo tu corazón, y de toda tu alma, y con todas tus fuerzas.", it: "Tu amerai il Signore, il tuo Dio, con tutto il tuo cuore, con tutta l'anima tua e con tutte le tue forze." } },
    { book: "Deuteronomy", chapter: 31, verse: "6", reference: "Deuteronomy 31:6", text: { en: "Be strong and of a good courage, fear not, nor be afraid of them: for the LORD thy God, he it is that doth go with thee; he will not fail thee, nor forsake thee.", es: "Esforzaos y cobrad ánimo; no temáis, ni tengáis miedo de ellos, porque el Señor tu Dios es el que va contigo; no te dejará, ni te desamparará.", it: "Siate forti e coraggiosi, non temete e non vi spaventate di loro, perché il Signore, il tuo Dio, è colui che cammina con te; egli non ti lascerà e non ti abbandonerà." } },
    { book: "Deuteronomy", chapter: 31, verse: "8", reference: "Deuteronomy 31:8", text: { en: "And the LORD, he it is that doth go before thee; he will be with thee, he will not fail thee, neither forsake thee: fear not, neither be dismayed.", es: "Y el Señor va delante de ti; él estará contigo, no te dejará, ni te desamparará; no temas ni te intimides.", it: "Il Signore stesso camminerà davanti a te; egli sarà con te, non ti lascerà e non ti abbandonerà; non temere e non ti sgomentare." } }
  ],
  "Joshua": [
    { book: "Joshua", chapter: 1, verse: "5", reference: "Joshua 1:5", text: { en: "I will not fail thee, nor forsake thee.", es: "No te dejaré, ni te desampararé.", it: "Io non ti lascerò e non ti abbandonerò." } },
    { book: "Joshua", chapter: 1, verse: "9", reference: "Joshua 1:9", text: { en: "Have not I commanded thee? Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.", es: "Mira que te mando que te esfuerces y seas valiente; no temas ni desmayes, porque el Señor tu Dios estará contigo en dondequiera que vayas.", it: "Non te l'ho io comandato? Sii forte e coraggioso; non ti spaventare e non ti sgomentare, perché il Signore, il tuo Dio, sarà con te dovunque andrai." } },
    { book: "Joshua", chapter: 24, verse: "15", reference: "Joshua 24:15", text: { en: "But as for me and my house, we will serve the LORD.", es: "Pero yo y mi casa serviremos al Señor.", it: "Ma io e la mia casa serviremo il Signore." } }
  ],
  "Judges": [
    { book: "Judges", chapter: 6, verse: "12", reference: "Judges 6:12", text: { en: "The LORD is with thee, thou mighty man of valour.", es: "El Señor está contigo, varón esforzado y valiente.", it: "Il Signore è con te, uomo forte e valoroso!" } }
  ],
  "Ruth": [
    { book: "Ruth", chapter: 1, verse: "16", reference: "Ruth 1:16", text: { en: "Whither thou goest, I will go; and where thou lodgest, I will lodge: thy people shall be my people, and thy God my God.", es: "Donde tú vayas, iré yo; y donde tú vivas, viviré. Tu pueblo será mi pueblo, y tu Dios mi Dios.", it: "Dove andrai tu, andrò anch'io; e dove ti fermerai, mi fermerò; il tuo popolo sarà il mio popolo, e il tuo Dio sarà il mio Dio." } },
    { book: "Ruth", chapter: 2, verse: "12", reference: "Ruth 2:12", text: { en: "The LORD recompense thy work, and a full reward be given thee of the LORD God of Israel, under whose wings thou art come to trust.", es: "El Señor recompense tu obra, y tu galardón sea cumplido de parte del Señor Dios de Israel, bajo cuyas alas has venido a refugiarte.", it: "Il Signore ti ricompensi di quello che hai fatto, e il tuo salario ti sia pagato pienamente dal Signore, Dio d'Israele, sotto le cui ali sei venuta a rifugiarti." } }
  ],
  "1 Samuel": [
    { book: "1 Samuel", chapter: 1, verse: "27", reference: "1 Samuel 1:27", text: { en: "For this child I prayed; and the LORD hath given me my petition which I asked of him.", es: "Por este niño oraba, y el Señor me dio lo que le pedí.", it: "Per questo fanciullo pregai; e il Signore mi ha concesso quello che gli avevo chiesto." } },
    { book: "1 Samuel", chapter: 2, verse: "2", reference: "1 Samuel 2:2", text: { en: "There is none holy as the LORD: for there is none beside thee: neither is there any rock like our God.", es: "No hay santo como el Señor; porque no hay ninguno fuera de ti, y no hay refugio como el Dios nuestro.", it: "Non c'è nessun santo come il Signore, poiché non c'è nessuno all'infuori di te, e non c'è roccia come il nostro Dio." } },
    { book: "1 Samuel", chapter: 3, verse: "9", reference: "1 Samuel 3:9", text: { en: "Speak, LORD; for thy servant heareth.", es: "Habla, Señor, porque tu siervo oye.", it: "Parla, Signore, perché il tuo servo ascolta." } },
    { book: "1 Samuel", chapter: 7, verse: "12", reference: "1 Samuel 7:12", text: { en: "Then Samuel took a stone... and called the name of it Ebenezer, saying, Hitherto hath the LORD helped us.", es: "Tomó luego Samuel una piedra... y le puso por nombre Eben-ezer, diciendo: Hasta aquí nos ayudó el Señor.", it: "Allora Samuele prese una pietra... e la chiamò Eben-Ezer, dicendo: Fin qui il Signore ci ha soccorsi." } },
    { book: "1 Samuel", chapter: 12, verse: "24", reference: "1 Samuel 12:24", text: { en: "Only fear the LORD, and serve him in truth with all your heart.", es: "Solamente temed al Señor y servidle de verdad con todo vuestro corazón.", it: "Soltanto temete il Signore e servitelo fedelmente con tutto il vostro cuore." } },
    { book: "1 Samuel", chapter: 15, verse: "22", reference: "1 Samuel 15:22", text: { en: "To obey is better than sacrifice, and to hearken than the fat of rams.", es: "El obedecer es mejor que los sacrificios, y el prestar atención que la grosura de los carneros.", it: "Ubbidire è meglio del sacrificio, dare ascolto vale più del grasso dei montoni." } },
    { book: "1 Samuel", chapter: 16, verse: "7", reference: "1 Samuel 16:7", text: { en: "The LORD seeth not as man seeth; for man looketh on the outward appearance, but the LORD looketh on the heart.", es: "El Señor no mira lo que mira el hombre; pues el hombre mira lo que está delante de sus ojos, pero el Señor mira el corazón.", it: "Il Signore non guarda a quello che guarda l'uomo; l'uomo guarda all'apparenza, ma il Signore guarda al cuore." } },
    { book: "1 Samuel", chapter: 17, verse: "47", reference: "1 Samuel 17:47", text: { en: "The battle is the LORD's, and he will give you into our hands.", es: "Del Señor es la batalla, y él os entregará en nuestras manos.", it: "La battaglia è del Signore, ed egli vi darà nelle nostre mani." } }
  ],
  "2 Samuel": [
    { book: "2 Samuel", chapter: 7, verse: "22", reference: "2 Samuel 7:22", text: { en: "Wherefore thou art great, O LORD God: for there is none like thee.", es: "Por tanto, tú eres grande, oh Señor Dios; porque no hay como tú.", it: "Tu sei davvero grande, Signore Dio! Infatti non c'è nessuno pari a te." } },
    { book: "2 Samuel", chapter: 22, verse: "2-3", reference: "2 Samuel 22:2-3", text: { en: "The LORD is my rock, and my fortress, and my deliverer.", es: "El Señor es mi roca y mi fortaleza, y mi libertador.", it: "Il Signore è la mia rocca, la mia fortezza, il mio liberatore." } }
  ],
  "1 Kings": [
    { book: "1 Kings", chapter: 3, verse: "9", reference: "1 Kings 3:9", text: { en: "Give therefore thy servant an understanding heart to judge thy people.", es: "Da, pues, a tu siervo corazón entendido para juzgar a tu pueblo.", it: "Dà dunque al tuo servo un cuore intelligente perché sappia amministrare la giustizia per il tuo popolo." } },
    { book: "1 Kings", chapter: 8, verse: "56", reference: "1 Kings 8:56", text: { en: "There hath not failed one word of all his good promise.", es: "No ha faltado una palabra de todas sus buenas promesas.", it: "Non una sola delle buone parole che il Signore aveva dette è caduta a terra." } },
    { book: "1 Kings", chapter: 18, verse: "21", reference: "1 Kings 18:21", text: { en: "How long halt ye between two opinions? if the LORD be God, follow him.", es: "¿Hasta cuándo claudicaréis vosotros entre dos pensamientos? Si el Señor es Dios, seguidle.", it: "Fino a quando zoppicherete dai due lati? Se il Signore è Dio, seguitelo." } },
    { book: "1 Kings", chapter: 19, verse: "12", reference: "1 Kings 19:12", text: { en: "And after the fire a still small voice.", es: "Y después del fuego un silbo apacible y delicado.", it: "E dopo il fuoco, un suono dolce e sommesso." } }
  ],
  "2 Kings": [
    { book: "2 Kings", chapter: 6, verse: "16", reference: "2 Kings 6:16", text: { en: "Fear not: for they that be with us are more than they that be with them.", es: "No tengas miedo, porque más son los que están con nosotros que los que están con ellos.", it: "Non temere, perché quelli che sono con noi sono più numerosi di quelli che sono con loro." } },
    { book: "2 Kings", chapter: 20, verse: "5", reference: "2 Kings 20:5", text: { en: "I have heard thy prayer, I have seen thy tears: behold, I will heal thee.", es: "He oído tu oración, y he visto tus lágrimas; he aquí que yo te sanaré.", it: "Ho udito la tua preghiera e ho visto le tue lacrime; ecco, io ti guarirò." } }
  ],
  "1 Chronicles": [
    { book: "1 Chronicles", chapter: 16, verse: "11", reference: "1 Chronicles 16:11", text: { en: "Seek the LORD and his strength, seek his face continually.", es: "Buscad al Señor y su poder; buscad siempre su rostro.", it: "Cercate il Signore e la sua forza, cercate sempre il suo volto." } },
    { book: "1 Chronicles", chapter: 29, verse: "11", reference: "1 Chronicles 29:11", text: { en: "Thine, O LORD, is the greatness, and the power, and the glory, and the victory, and the majesty.", es: "Tuya es, oh Señor, la magnificencia y el poder, la gloria, la victoria y el honor.", it: "Tua, o Signore, è la grandezza, la potenza, la gloria, lo splendore, la maestà." } }
  ],
  "2 Chronicles": [
    { book: "2 Chronicles", chapter: 7, verse: "14", reference: "2 Chronicles 7:14", text: { en: "If my people, which are called by my name, shall humble themselves, and pray, and seek my face, and turn from their wicked ways; then will I hear from heaven, and will forgive their sin, and will heal their land.", es: "Si se humillare mi pueblo, sobre el cual mi nombre es invocado, y oraren, y buscaren mi rostro, y se convirtieren de sus malos caminos; entonces yo oiré desde los cielos, y perdonaré sus pecados, y sanaré su tierra.", it: "Se il mio popolo, sul quale è invocato il mio nome, si umilia, prega, cerca la mia faccia e si converte dalle sue vie malvagie, io lo esaudirò dal cielo, perdonerò i suoi peccati e guarirò il suo paese." } },
    { book: "2 Chronicles", chapter: 20, verse: "15", reference: "2 Chronicles 20:15", text: { en: "Be not afraid nor dismayed by reason of this great multitude; for the battle is not yours, but God's.", es: "No temáis ni os amedrentéis delante de esta multitud tan grande, porque no es vuestra la guerra, sino de Dios.", it: "Non temete e non vi sgomentate a causa di questa gran moltitudine; poiché la battaglia non è vostra, ma di Dio." } }
  ],
  "Ezra": [
    { book: "Ezra", chapter: 8, verse: "22", reference: "Ezra 8:22", text: { en: "The hand of our God is upon all them for good that seek him.", es: "La mano de nuestro Dios es para bien sobre todos los que le buscan.", it: "La mano del nostro Dio è su tutti quelli che lo cercano, per il loro bene." } }
  ],
  "Nehemiah": [
    { book: "Nehemiah", chapter: 8, verse: "10", reference: "Nehemiah 8:10", text: { en: "The joy of the LORD is your strength.", es: "El gozo del Señor es vuestra fuerza.", it: "La gioia del Signore è la vostra forza." } }
  ],
  "Esther": [
    { book: "Esther", chapter: 4, verse: "14", reference: "Esther 4:14", text: { en: "Who knoweth whether thou art come to the kingdom for such a time as this?", es: "¿Y quién sabe si para esta hora has llegado al reino?", it: "Chi sa se non sei pervenuta a dignità regale proprio per un tempo come questo?" } }
  ],
  "Job": [
    { book: "Job", chapter: 19, verse: "25", reference: "Job 19:25", text: { en: "For I know that my redeemer liveth, and that he shall stand at the latter day upon the earth.", es: "Yo sé que mi Redentor vive, y al fin se levantará sobre el polvo.", it: "Ma io so che il mio Redentore vive, e che alla fine si alzerà sulla terra." } },
    { book: "Job", chapter: 23, verse: "10", reference: "Job 23:10", text: { en: "But he knoweth the way that I take: when he hath tried me, I shall come forth as gold.", es: "Mas él conoce mi camino; me probará, y saldré como oro.", it: "Ma egli conosce la via che io seguo; se mi mettesse alla prova, ne uscirei come l'oro." } },
    { book: "Job", chapter: 42, verse: "2", reference: "Job 42:2", text: { en: "I know that thou canst do every thing, and that no thought can be withholden from thee.", es: "Yo conozco que todo lo puedes, y que no hay pensamiento que se esconda de ti.", it: "Io so che tu puoi tutto e che nessun tuo disegno può essere impedito." } }
  ],
  "Psalms": [
    { book: "Psalms", chapter: 1, verse: "1", reference: "Psalm 1:1", text: { en: "Blessed is the man that walketh not in the counsel of the ungodly.", es: "Bienaventurado el varón que no anduvo en consejo de malos.", it: "Beato l'uomo che non cammina secondo il consiglio degli empi." } },
    { book: "Psalms", chapter: 23, verse: "1", reference: "Psalm 23:1", text: { en: "The LORD is my shepherd; I shall not want.", es: "El Señor es mi pastor; nada me faltará.", it: "Il Signore è il mio pastore; nulla mi mancherà." } },
    { book: "Psalms", chapter: 27, verse: "1", reference: "Psalm 27:1", text: { en: "The LORD is my light and my salvation; whom shall I fear?", es: "El Señor es mi luz y mi salvación; ¿de quién temeré?", it: "Il Signore è la mia luce e la mia salvezza; di chi avrò paura?" } },
    { book: "Psalms", chapter: 46, verse: "1", reference: "Psalm 46:1", text: { en: "God is our refuge and strength, a very present help in trouble.", es: "Dios es nuestro amparo y fortaleza, nuestro pronto auxilio en las tribulaciones.", it: "Dio è per noi un rifugio e una forza, un aiuto sempre pronto nelle difficoltà." } },
    { book: "Psalms", chapter: 46, verse: "10", reference: "Psalm 46:10", text: { en: "Be still, and know that I am God.", es: "Estad quietos, y conoced que yo soy Dios.", it: "Fermatevi e riconoscete che io sono Dio." } },
    { book: "Psalms", chapter: 91, verse: "1", reference: "Psalm 91:1", text: { en: "He that dwelleth in the secret place of the most High shall abide under the shadow of the Almighty.", es: "El que habita al abrigo del Altísimo morará bajo la sombra del Omnipotente.", it: "Chi dimora nel riparo dell'Altissimo riposa all'ombra dell'Onnipotente." } },
    { book: "Psalms", chapter: 100, verse: "5", reference: "Psalm 100:5", text: { en: "For the LORD is good; his mercy is everlasting; and his truth endureth to all generations.", es: "Porque el Señor es bueno; para siempre es su misericordia, y su verdad por todas las generaciones.", it: "Poiché il Signore è buono; la sua bontà dura in eterno, la sua fedeltà per ogni generazione." } },
    { book: "Psalms", chapter: 119, verse: "105", reference: "Psalm 119:105", text: { en: "Thy word is a lamp unto my feet, and a light unto my path.", es: "Lámpara es a mis pies tu palabra, y lumbrera a mi camino.", it: "La tua parola è una lampada al mio piede e una luce sul mio sentiero." } },
    { book: "Psalms", chapter: 121, verse: "1-2", reference: "Psalm 121:1-2", text: { en: "I will lift up mine eyes unto the hills, from whence cometh my help. My help cometh from the LORD.", es: "Alzaré mis ojos a los montes; ¿de dónde vendrá mi socorro? Mi socorro viene del Señor.", it: "Alzo gli occhi verso i monti: da dove mi verrà l'aiuto? Il mio aiuto viene dal Signore." } },
    { book: "Psalms", chapter: 139, verse: "14", reference: "Psalm 139:14", text: { en: "I will praise thee; for I am fearfully and wonderfully made.", es: "Te alabaré; porque formidables, maravillosas son tus obras.", it: "Ti lodo perché sono stato fatto in modo stupendo e meraviglioso." } },
    { book: "Psalms", chapter: 150, verse: "6", reference: "Psalm 150:6", text: { en: "Let every thing that hath breath praise the LORD.", es: "Todo lo que respira alabe al Señor.", it: "Ogni cosa che respira lodi il Signore." } }
  ],
  "Proverbs": [
    { book: "Proverbs", chapter: 1, verse: "7", reference: "Proverbs 1:7", text: { en: "The fear of the LORD is the beginning of knowledge.", es: "El principio de la sabiduría es el temor del Señor.", it: "Il timore del Signore è il principio della scienza." } },
    { book: "Proverbs", chapter: 3, verse: "5-6", reference: "Proverbs 3:5-6", text: { en: "Trust in the LORD with all thine heart; and lean not unto thine own understanding. In all thy ways acknowledge him, and he shall direct thy paths.", es: "Fíate del Señor de todo tu corazón, y no te apoyes en tu propia prudencia. Reconócelo en todos tus caminos, y él enderezará tus veredas.", it: "Confida nel Signore con tutto il cuore e non ti appoggiare sul tuo discernimento. Riconoscilo in tutte le tue vie, ed egli appianerà i tuoi sentieri." } },
    { book: "Proverbs", chapter: 4, verse: "23", reference: "Proverbs 4:23", text: { en: "Keep thy heart with all diligence; for out of it are the issues of life.", es: "Sobre toda cosa guardada, guarda tu corazón; porque de él mana la vida.", it: "Custodisci il tuo cuore più di ogni altra cosa, poiché da esso provengono le sorgenti della vita." } },
    { book: "Proverbs", chapter: 16, verse: "3", reference: "Proverbs 16:3", text: { en: "Commit thy works unto the LORD, and thy thoughts shall be established.", es: "Encomienda al Señor tus obras, y tus pensamientos serán afirmados.", it: "Affida al Signore le tue opere, e i tuoi progetti avranno successo." } },
    { book: "Proverbs", chapter: 22, verse: "6", reference: "Proverbs 22:6", text: { en: "Train up a child in the way he should go: and when he is old, he will not depart from it.", es: "Instruye al niño en su camino, y aun cuando fuere viejo no se apartará de él.", it: "Educa il fanciullo secondo la via da seguire; anche quando sarà vecchio, non se ne allontanerà." } }
  ],
  "Isaiah": [
    { book: "Isaiah", chapter: 40, verse: "31", reference: "Isaiah 40:31", text: { en: "But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles.", es: "Pero los que esperan en el Señor tendrán nuevas fuerzas; levantarán alas como las águilas.", it: "Ma quelli che sperano nel Signore acquistano nuove forze, si alzano a volo come aquile." } },
    { book: "Isaiah", chapter: 41, verse: "10", reference: "Isaiah 41:10", text: { en: "Fear thou not; for I am with thee: be not dismayed; for I am thy God.", es: "No temas, porque yo estoy contigo; no desmayes, porque yo soy tu Dios.", it: "Tu, non temere, perché io sono con te; non ti smarrire, perché io sono il tuo Dio." } },
    { book: "Isaiah", chapter: 43, verse: "2", reference: "Isaiah 43:2", text: { en: "When thou passest through the waters, I will be with thee.", es: "Cuando pases por las aguas, yo estaré contigo.", it: "Quando passerai attraverso le acque, io sarò con te." } },
    { book: "Isaiah", chapter: 53, verse: "5", reference: "Isaiah 53:5", text: { en: "But he was wounded for our transgressions, he was bruised for our iniquities: the chastisement of our peace was upon him; and with his stripes we are healed.", es: "Mas él herido fue por nuestras rebeliones, molido por nuestros pecados; el castigo de nuestra paz fue sobre él, y por su llaga fuimos nosotros curados.", it: "Egli è stato trafitto per le nostre trasgressioni, schiacciato per le nostre iniquità; il castigo per cui abbiamo pace è caduto su di lui e per le sue lividure noi siamo stati guariti." } },
    { book: "Isaiah", chapter: 55, verse: "11", reference: "Isaiah 55:11", text: { en: "So shall my word be that goeth forth out of my mouth: it shall not return unto me void.", es: "Así será mi palabra que sale de mi boca; no volverá a mí vacía.", it: "Così è della mia parola, uscita dalla mia bocca: essa non torna a me a vuoto." } }
  ],
  "Jeremiah": [
    { book: "Jeremiah", chapter: 29, verse: "11", reference: "Jeremiah 29:11", text: { en: "For I know the thoughts that I think toward you, saith the LORD, thoughts of peace, and not of evil, to give you an expected end.", es: "Porque yo sé los pensamientos que tengo acerca de vosotros, dice el Señor, pensamientos de paz, y no de mal, para daros el fin que esperáis.", it: "Io so i pensieri che ho per voi, dice il Signore: pensieri di pace e non di male, per darvi un avvenire e una speranza." } },
    { book: "Jeremiah", chapter: 33, verse: "3", reference: "Jeremiah 33:3", text: { en: "Call unto me, and I will answer thee, and shew thee great and mighty things, which thou knowest not.", es: "Clama a mí, y yo te responderé, y te enseñaré cosas grandes y ocultas que tú no conoces.", it: "Invocami, e io ti risponderò e ti annuncerò cose grandi e impenetrabili che tu non conosci." } }
  ],
  "Matthew": [
    { book: "Matthew", chapter: 5, verse: "14", reference: "Matthew 5:14", text: { en: "Ye are the light of the world. A city that is set on an hill cannot be hid.", es: "Vosotros sois la luz del mundo; una ciudad asentada sobre un monte no se puede esconder.", it: "Voi siete la luce del mondo. Una città posta sopra un monte non può essere nascosta." } },
    { book: "Matthew", chapter: 6, verse: "33", reference: "Matthew 6:33", text: { en: "But seek ye first the kingdom of God, and his righteousness; and all these things shall be added unto you.", es: "Mas buscad primeramente el reino de Dios y su justicia, y todas estas cosas os serán añadidas.", it: "Cercate prima il regno di Dio e la sua giustizia, e tutte queste cose vi saranno date in più." } },
    { book: "Matthew", chapter: 11, verse: "28", reference: "Matthew 11:28", text: { en: "Come unto me, all ye that labour and are heavy laden, and I will give you rest.", es: "Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.", it: "Venite a me, voi tutti che siete affaticati e oppressi, e io vi darò riposo." } },
    { book: "Matthew", chapter: 28, verse: "20", reference: "Matthew 28:20", text: { en: "Lo, I am with you always, even unto the end of the world.", es: "He aquí yo estoy con vosotros todos los días, hasta el fin del mundo.", it: "Ed ecco, io sono con voi tutti i giorni, sino alla fine dell'età presente." } }
  ],
  "John": [
    { book: "John", chapter: 3, verse: "16", reference: "John 3:16", text: { en: "For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.", es: "Porque de tal manera amó Dios al mundo, que ha dado a su Hijo unigénito, para que todo aquel que en él cree, no se pierda, mas tenga vida eterna.", it: "Perché Dio ha tanto amato il mondo, che ha dato il suo unigenito Figlio, affinché chiunque crede in lui non perisca, ma abbia vita eterna." } },
    { book: "John", chapter: 8, verse: "32", reference: "John 8:32", text: { en: "And ye shall know the truth, and the truth shall make you free.", es: "Y conoceréis la verdad, y la verdad os hará libres.", it: "E conoscerete la verità, e la verità vi farà liberi." } },
    { book: "John", chapter: 10, verse: "10", reference: "John 10:10", text: { en: "I am come that they might have life, and that they might have it more abundantly.", es: "Yo he venido para que tengan vida, y para que la tengan en abundancia.", it: "Io sono venuto perché abbiano la vita e l'abbiano in abbondanza." } },
    { book: "John", chapter: 14, verse: "6", reference: "John 14:6", text: { en: "I am the way, the truth, and the life: no man cometh unto the Father, but by me.", es: "Yo soy el camino, y la verdad, y la vida; nadie viene al Padre, sino por mí.", it: "Io sono la via, la verità e la vita; nessuno viene al Padre se non per mezzo di me." } },
    { book: "John", chapter: 14, verse: "27", reference: "John 14:27", text: { en: "Peace I leave with you, my peace I give unto you: not as the world giveth, give I unto you. Let not your heart be troubled, neither let it be afraid.", es: "La paz os dejo, mi paz os doy; yo no os la doy como el mundo la da. No se turbe vuestro corazón, ni tenga miedo.", it: "Vi lascio la pace, vi do la mia pace. Io non vi do come il mondo dà. Il vostro cuore non sia turbato e non abbia paura." } },
    { book: "John", chapter: 15, verse: "5", reference: "John 15:5", text: { en: "I am the vine, ye are the branches: He that abideth in me, and I in him, the same bringeth forth much fruit.", es: "Yo soy la vid, vosotros los pámpanos; el que permanece en mí, y yo en él, éste lleva mucho fruto.", it: "Io sono la vite, voi siete i tralci. Colui che dimora in me, e nel quale io dimoro, porta molto frutto." } },
    { book: "John", chapter: 16, verse: "33", reference: "John 16:33", text: { en: "In the world ye shall have tribulation: but be of good cheer; I have overcome the world.", es: "En el mundo tendréis aflicción; pero confiad, yo he vencido al mundo.", it: "Nel mondo avrete tribolazione; ma fatevi coraggio, io ho vinto il mondo." } }
  ],
  "Romans": [
    { book: "Romans", chapter: 5, verse: "8", reference: "Romans 5:8", text: { en: "But God commendeth his love toward us, in that, while we were yet sinners, Christ died for us.", es: "Mas Dios muestra su amor para con nosotros, en que siendo aún pecadores, Cristo murió por nosotros.", it: "Ma Dio mostra il suo amore verso di noi nel fatto che, mentre eravamo ancora peccatori, Cristo è morto per noi." } },
    { book: "Romans", chapter: 8, verse: "28", reference: "Romans 8:28", text: { en: "And we know that all things work together for good to them that love God, to them who are the called according to his purpose.", es: "Y sabemos que a los que aman a Dios, todas las cosas les ayudan a bien, esto es, a los que conforme a su propósito son llamados.", it: "Or sappiamo che tutte le cose cooperano al bene di quelli che amano Dio, di quelli che sono chiamati secondo il suo disegno." } },
    { book: "Romans", chapter: 8, verse: "31", reference: "Romans 8:31", text: { en: "If God be for us, who can be against us?", es: "Si Dios es por nosotros, ¿quién contra nosotros?", it: "Se Dio è per noi, chi sarà contro di noi?" } },
    { book: "Romans", chapter: 8, verse: "38-39", reference: "Romans 8:38-39", text: { en: "For I am persuaded, that neither death, nor life, nor angels, nor principalities, nor powers, nor things present, nor things to come, nor height, nor depth, nor any other creature, shall be able to separate us from the love of God.", es: "Por lo cual estoy seguro de que ni la muerte, ni la vida, ni ángeles, ni principados, ni potestades, ni lo presente, ni lo por venir, ni lo alto, ni lo profundo, ni ninguna otra cosa creada nos podrá separar del amor de Dios.", it: "Infatti sono persuaso che né morte, né vita, né angeli, né principati, né cose presenti, né cose future, né potenze, né altezza, né profondità, né alcun'altra creatura potranno separarci dall'amore di Dio." } },
    { book: "Romans", chapter: 12, verse: "2", reference: "Romans 12:2", text: { en: "Be not conformed to this world: but be ye transformed by the renewing of your mind.", es: "No os conforméis a este siglo, sino transformaos por medio de la renovación de vuestro entendimiento.", it: "Non conformatevi a questo mondo, ma siate trasformati mediante il rinnovamento della vostra mente." } }
  ],
  "Philippians": [
    { book: "Philippians", chapter: 1, verse: "6", reference: "Philippians 1:6", text: { en: "Being confident of this very thing, that he which hath begun a good work in you will perform it until the day of Jesus Christ.", es: "Estando persuadido de esto, que el que comenzó en vosotros la buena obra, la perfeccionará hasta el día de Jesucristo.", it: "Avendo questa fiducia: che colui che ha cominciato in voi un'opera buona, la porterà a compimento fino al giorno di Cristo Gesù." } },
    { book: "Philippians", chapter: 4, verse: "6-7", reference: "Philippians 4:6-7", text: { en: "Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God. And the peace of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.", es: "Por nada estéis afanosos, sino sean conocidas vuestras peticiones delante de Dios en toda oración y ruego, con acción de gracias. Y la paz de Dios, que sobrepasa todo entendimiento, guardará vuestros corazones y vuestros pensamientos en Cristo Jesús.", it: "Non angustiatevi di nulla, ma in ogni cosa fate conoscere le vostre richieste a Dio in preghiere e suppliche, accompagnate da ringraziamenti. E la pace di Dio, che supera ogni intelligenza, custodirà i vostri cuori e i vostri pensieri in Cristo Gesù." } },
    { book: "Philippians", chapter: 4, verse: "13", reference: "Philippians 4:13", text: { en: "I can do all things through Christ which strengtheneth me.", es: "Todo lo puedo en Cristo que me fortalece.", it: "Io posso ogni cosa in colui che mi fortifica." } },
    { book: "Philippians", chapter: 4, verse: "19", reference: "Philippians 4:19", text: { en: "But my God shall supply all your need according to his riches in glory by Christ Jesus.", es: "Mi Dios, pues, suplirá todo lo que os falta conforme a sus riquezas en gloria en Cristo Jesús.", it: "Il mio Dio provvederà a ogni vostro bisogno secondo la sua gloriosa ricchezza in Cristo Gesù." } }
  ],
  "Hebrews": [
    { book: "Hebrews", chapter: 11, verse: "1", reference: "Hebrews 11:1", text: { en: "Now faith is the substance of things hoped for, the evidence of things not seen.", es: "Es, pues, la fe la certeza de lo que se espera, la convicción de lo que no se ve.", it: "Or la fede è certezza di cose che si sperano, dimostrazione di realtà che non si vedono." } },
    { book: "Hebrews", chapter: 12, verse: "2", reference: "Hebrews 12:2", text: { en: "Looking unto Jesus the author and finisher of our faith.", es: "Puestos los ojos en Jesús, el autor y consumador de la fe.", it: "Fissando lo sguardo su Gesù, colui che crea la fede e la rende perfetta." } },
    { book: "Hebrews", chapter: 13, verse: "5", reference: "Hebrews 13:5", text: { en: "I will never leave thee, nor forsake thee.", es: "No te desampararé, ni te dejaré.", it: "Io non ti lascerò e non ti abbandonerò." } },
    { book: "Hebrews", chapter: 13, verse: "8", reference: "Hebrews 13:8", text: { en: "Jesus Christ the same yesterday, and to day, and for ever.", es: "Jesucristo es el mismo ayer, y hoy, y por los siglos.", it: "Gesù Cristo è lo stesso ieri, oggi e in eterno." } }
  ],
  "James": [
    { book: "James", chapter: 1, verse: "5", reference: "James 1:5", text: { en: "If any of you lack wisdom, let him ask of God, that giveth to all men liberally, and upbraideth not; and it shall be given him.", es: "Y si alguno de vosotros tiene falta de sabiduría, pídala a Dios, el cual da a todos abundantemente y sin reproche, y le será dada.", it: "Se qualcuno di voi manca di sapienza, la chieda a Dio che dona a tutti generosamente senza rimproverare, e gli sarà data." } },
    { book: "James", chapter: 4, verse: "8", reference: "James 4:8", text: { en: "Draw nigh to God, and he will draw nigh to you.", es: "Acercaos a Dios, y él se acercará a vosotros.", it: "Avvicinatevi a Dio, ed egli si avvicinerà a voi." } }
  ],
  "1 Peter": [
    { book: "1 Peter", chapter: 5, verse: "7", reference: "1 Peter 5:7", text: { en: "Casting all your care upon him; for he careth for you.", es: "Echando toda vuestra ansiedad sobre él, porque él tiene cuidado de vosotros.", it: "Gettando su di lui ogni vostra preoccupazione, perché egli ha cura di voi." } }
  ],
  "1 John": [
    { book: "1 John", chapter: 1, verse: "9", reference: "1 John 1:9", text: { en: "If we confess our sins, he is faithful and just to forgive us our sins, and to cleanse us from all unrighteousness.", es: "Si confesamos nuestros pecados, él es fiel y justo para perdonar nuestros pecados, y limpiarnos de toda maldad.", it: "Se confessiamo i nostri peccati, egli è fedele e giusto da perdonarci i peccati e purificarci da ogni iniquità." } },
    { book: "1 John", chapter: 4, verse: "4", reference: "1 John 4:4", text: { en: "Greater is he that is in you, than he that is in the world.", es: "Mayor es el que está en vosotros, que el que está en el mundo.", it: "Colui che è in voi è più grande di colui che è nel mondo." } },
    { book: "1 John", chapter: 4, verse: "18", reference: "1 John 4:18", text: { en: "There is no fear in love; but perfect love casteth out fear.", es: "En el amor no hay temor, sino que el perfecto amor echa fuera el temor.", it: "Nell'amore non c'è paura; anzi, l'amore perfetto caccia via la paura." } }
  ],
  "Revelation": [
    { book: "Revelation", chapter: 3, verse: "20", reference: "Revelation 3:20", text: { en: "Behold, I stand at the door, and knock: if any man hear my voice, and open the door, I will come in to him.", es: "He aquí, yo estoy a la puerta y llamo; si alguno oye mi voz y abre la puerta, entraré a él.", it: "Ecco, io sto alla porta e busso: se qualcuno ode la mia voce e apre la porta, io entrerò da lui." } },
    { book: "Revelation", chapter: 21, verse: "4", reference: "Revelation 21:4", text: { en: "And God shall wipe away all tears from their eyes; and there shall be no more death, neither sorrow, nor crying, neither shall there be any more pain.", es: "Enjugará Dios toda lágrima de los ojos de ellos; y ya no habrá muerte, ni habrá más llanto, ni clamor, ni dolor.", it: "Egli asciugherà ogni lacrima dai loro occhi e non ci sarà più la morte, né cordoglio, né grido, né dolore." } }
  ]
};

export function getVersesForChapters(book: string, startChapter: number, endChapter: number): EncouragingVerse[] {
  const bookVerses = ENCOURAGING_VERSES[book] || [];
  return bookVerses.filter(v => v.chapter >= startChapter && v.chapter <= endChapter);
}

export function getVersesForReading(readings: { book: string; startChapter: number; endChapter: number }[], language: string = 'en'): EncouragingVerse[] {
  const allVerses: EncouragingVerse[] = [];
  
  for (const reading of readings) {
    const verses = getVersesForChapters(reading.book, reading.startChapter, reading.endChapter);
    allVerses.push(...verses);
  }
  
  return allVerses.slice(0, 5);
}

export function getVerseText(verse: EncouragingVerse, language: string): string {
  const lang = language as keyof typeof verse.text;
  return verse.text[lang] || verse.text.en;
}
