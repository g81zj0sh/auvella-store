import type { LanguageCode } from "./preferences";

/**
 * Master translation table. Keys are the exact English strings used across
 * the store (trimmed). Values are arrays of [fr, es, de, it, nl, pt, ar, zh, ja].
 * Missing keys fall back to the original English text — so adding more
 * languages or strings is purely additive.
 */
const ORDER: LanguageCode[] = ["fr", "es", "de", "it", "nl", "pt", "ar", "zh", "ja"];

const DICT: Record<string, string[]> = {
  // Header / promo
  "Buy 3, Get 30% Off on Bodysuits — Shop Now": [
    "Achetez-en 3, obtenez 30 % de réduction sur les bodys — Achetez maintenant",
    "Compra 3 y obtén un 30% de descuento en bodies — Compra ahora",
    "Kaufe 3, erhalte 30 % Rabatt auf Bodys — Jetzt shoppen",
    "Acquista 3, ottieni il 30% di sconto sui body — Acquista ora",
    "Koop er 3, krijg 30% korting op bodysuits — Shop nu",
    "Compre 3, ganhe 30% de desconto em bodysuits — Compre agora",
    "اشترِ 3 واحصل على خصم 30٪ على البودي سوت — تسوّق الآن",
    "购买3件，紧身衣享7折优惠 — 立即选购",
    "3点購入で全ボディスーツ30%オフ — 今すぐ購入",
  ],
  // Nav
  Home: ["Accueil", "Inicio", "Startseite", "Home", "Home", "Início", "الرئيسية", "首页", "ホーム"],
  Bodysuits: ["Bodys", "Bodies", "Bodys", "Body", "Bodysuits", "Bodysuits", "بودي سوت", "紧身衣", "ボディスーツ"],
  Dresses: ["Robes", "Vestidos", "Kleider", "Vestiti", "Jurken", "Vestidos", "فساتين", "连衣裙", "ドレス"],
  Robes: ["Peignoirs", "Batas", "Morgenmäntel", "Vestaglie", "Badjassen", "Roupões", "أرواب", "长袍", "ローブ"],
  Activewear: ["Sportwear", "Ropa deportiva", "Sportbekleidung", "Activewear", "Sportkleding", "Activewear", "ملابس رياضية", "运动服", "アクティブウェア"],
  Clothing: ["Vêtements", "Ropa", "Bekleidung", "Abbigliamento", "Kleding", "Roupas", "ملابس", "服装", "衣類"],
  Bras: ["Soutiens-gorge", "Sujetadores", "BHs", "Reggiseni", "BH's", "Sutiãs", "حمالات صدر", "文胸", "ブラ"],
  "New Arrivals": ["Nouveautés", "Novedades", "Neuheiten", "Novità", "Nieuw Binnen", "Novidades", "وصل حديثاً", "新品上架", "新着商品"],
  "Help Center": ["Centre d'aide", "Centro de ayuda", "Hilfecenter", "Centro Assistenza", "Helpcentrum", "Central de Ajuda", "مركز المساعدة", "帮助中心", "ヘルプセンター"],
  "Shop All": ["Tout voir", "Comprar todo", "Alles ansehen", "Acquista tutto", "Alles shoppen", "Comprar tudo", "تسوّق الكل", "全部商品", "すべて見る"],
  "By Style": ["Par style", "Por estilo", "Nach Stil", "Per stile", "Op stijl", "Por estilo", "حسب النمط", "按风格", "スタイル別"],
  "By Function": ["Par fonction", "Por función", "Nach Funktion", "Per funzione", "Op functie", "Por função", "حسب الوظيفة", "按功能", "機能別"],
  "By Sleeve": ["Par manche", "Por manga", "Nach Ärmel", "Per manica", "Op mouw", "Por manga", "حسب الكم", "按袖型", "袖タイプ別"],
  Mini: ["Mini", "Mini", "Mini", "Mini", "Mini", "Mini", "ميني", "迷你", "ミニ"],
  Midi: ["Midi", "Midi", "Midi", "Midi", "Midi", "Midi", "ميدي", "中长", "ミディ"],
  Maxi: ["Maxi", "Maxi", "Maxi", "Maxi", "Maxi", "Maxi", "ماكسي", "长款", "マキシ"],
  Tops: ["Hauts", "Tops", "Oberteile", "Top", "Tops", "Tops", "بلوزات", "上衣", "トップス"],
  Bottoms: ["Bas", "Pantalones", "Hosen", "Pantaloni", "Broeken", "Calças", "بناطيل", "下装", "ボトムス"],
  Sets: ["Ensembles", "Conjuntos", "Sets", "Set", "Sets", "Conjuntos", "أطقم", "套装", "セット"],
  Accessories: ["Accessoires", "Accesorios", "Accessoires", "Accessori", "Accessoires", "Acessórios", "إكسسوارات", "配饰", "アクセサリー"],
  Bralettes: ["Brassières", "Bralettes", "Bralettes", "Bralette", "Bralettes", "Bralettes", "براليت", "无钢圈文胸", "ブラレット"],
  "Push Up": ["Push-up", "Push Up", "Push-up", "Push Up", "Push Up", "Push Up", "بوش أب", "聚拢型", "プッシュアップ"],
  Strapless: ["Sans bretelles", "Sin tirantes", "Trägerlos", "Senza spalline", "Strapless", "Sem alças", "بدون حمالات", "无肩带", "ストラップレス"],
  "Contact Us": ["Nous contacter", "Contáctenos", "Kontakt", "Contattaci", "Contact", "Fale conosco", "اتصل بنا", "联系我们", "お問い合わせ"],
  "Track Your Order": ["Suivi de commande", "Rastrear tu pedido", "Bestellung verfolgen", "Traccia il tuo ordine", "Bestelling volgen", "Rastrear seu pedido", "تتبع طلبك", "订单跟踪", "注文を追跡"],
  "Shipping & Returns": ["Livraison & retours", "Envíos y devoluciones", "Versand & Rückgabe", "Spedizioni e resi", "Verzending & retouren", "Envio e devoluções", "الشحن والإرجاع", "运输与退货", "配送と返品"],
  "Support Center": ["Centre de support", "Centro de soporte", "Support-Center", "Centro Supporto", "Supportcentrum", "Central de suporte", "مركز الدعم", "支持中心", "サポートセンター"],

  // Right cluster
  English: ["Français", "Español", "Deutsch", "Italiano", "Nederlands", "Português", "العربية", "中文", "日本語"],

  // Hero
  "The Auvella Edit": ["L'Édit Auvella", "La Edición Auvella", "Die Auvella-Auswahl", "L'Edit Auvella", "De Auvella Edit", "A Seleção Auvella", "مختارات أوفيلا", "Auvella精选", "Auvella エディット"],
  "Built for the day, not the photo.": ["Conçu pour la journée, pas pour la photo.", "Diseñado para el día, no para la foto.", "Gemacht für den Tag, nicht für das Foto.", "Pensato per la giornata, non per la foto.", "Gemaakt voor de dag, niet voor de foto.", "Feito para o dia, não para a foto.", "مصمم ليومكِ، لا للصورة.", "为一整天而造，而非为照片。", "写真のためでなく、一日のために。"],
  "Shapewear, bras and lounge built to hold where it helps and stay put all day.": [
    "Lingerie sculptante, soutiens-gorge et lounge conçus pour maintenir là où il le faut et rester en place toute la journée.",
    "Fajas, sujetadores y prendas de estar diseñados para sujetar donde hace falta y no moverse en todo el día.",
    "Shapewear, BHs und Loungewear, die dort halten, wo es zählt – und den ganzen Tag sitzen bleiben.",
    "Shapewear, reggiseni e lounge pensati per sostenere dove serve e restare al loro posto tutto il giorno.",
    "Shapewear, bh's en loungewear die houden waar het helpt en de hele dag blijven zitten.",
    "Modeladores, sutiãs e peças de estar feitos para segurar onde importa e ficar no lugar o dia todo.",
    "ملابس تنسيق القوام وحمالات الصدر وملابس الاسترخاء — تثبّت حيث يلزم وتبقى مكانها طوال اليوم.",
    "塑身衣、内衣与家居服 — 该收的地方收住，整天不移位。",
    "必要なところだけ支えて、一日中ずれない。シェイプウェア、ブラ、ラウンジウェア。",
  ],
  "Shop Best Sellers": ["Voir les best-sellers", "Comprar más vendidos", "Bestseller shoppen", "Acquista i best seller", "Shop bestsellers", "Comprar mais vendidos", "تسوّق الأكثر مبيعاً", "购买畅销品", "ベストセラーを見る"],
  "Explore Sleep & Lounge": ["Découvrir Sleep & Lounge", "Explorar Sleep & Lounge", "Sleep & Lounge entdecken", "Esplora Sleep & Lounge", "Ontdek Sleep & Lounge", "Explorar Sleep & Lounge", "اكتشف ملابس النوم", "探索睡衣家居", "スリープ＆ラウンジを探す"],
  "Loved by women for everyday comfort, sculpting support and elevated softness.": [
    "Aimée des femmes pour son confort quotidien, son maintien sculptant et sa douceur raffinée.",
    "Adorada por mujeres por su comodidad diaria, soporte modelador y suavidad elevada.",
    "Von Frauen geliebt für alltäglichen Komfort, formenden Halt und edle Weichheit.",
    "Amato dalle donne per comfort quotidiano, sostegno modellante e morbidezza raffinata.",
    "Geliefd door vrouwen voor dagelijks comfort, modellerende ondersteuning en verfijnde zachtheid.",
    "Amado por mulheres pelo conforto diário, suporte modelador e suavidade elevada.",
    "محبوبة من النساء لراحتها اليومية ودعمها المنحوت ونعومتها الراقية.",
    "深受女性喜爱，提供日常舒适、雕塑支撑和精致柔软感。",
    "毎日の快適さ、引き締めるサポート、上質なやわらかさで女性に愛されています。",
  ],

  // Sections
  "New & Trending": ["Nouveautés & Tendances", "Novedades y Tendencias", "Neu & Im Trend", "Nuovi & Di Tendenza", "Nieuw & Trending", "Novidades & Tendências", "جديد ورائج", "新品与流行", "新着＆トレンド"],
  "Fresh Drops": ["Nouvelles arrivées", "Lanzamientos", "Frische Drops", "Nuovi arrivi", "Nieuwe drops", "Novos lançamentos", "إصدارات جديدة", "新品发布", "新作ドロップ"],
  Trending: ["Tendances", "Tendencias", "Im Trend", "Di tendenza", "Trending", "Tendências", "رائج", "热门", "トレンド"],
  "View all items": ["Voir tous les articles", "Ver todos los artículos", "Alle Artikel ansehen", "Vedi tutti gli articoli", "Alle items bekijken", "Ver todos os itens", "عرض كل المنتجات", "查看全部", "すべて見る"],
  "View all": ["Voir tout", "Ver todo", "Alles ansehen", "Vedi tutto", "Bekijk alles", "Ver tudo", "عرض الكل", "查看全部", "すべて見る"],
  "No products found": ["Aucun produit trouvé", "No se encontraron productos", "Keine Produkte gefunden", "Nessun prodotto trovato", "Geen producten gevonden", "Nenhum produto encontrado", "لم يتم العثور على منتجات", "未找到商品", "商品が見つかりません"],

  // Trust badges
  "Soft Sculpting Fit": ["Coupe sculptante douce", "Ajuste modelador suave", "Sanft formende Passform", "Vestibilità modellante morbida", "Zacht modellerende pasvorm", "Modelagem suave", "قَصّة منحوتة ناعمة", "柔软塑形剪裁", "ソフトな引き締めフィット"],
  "Premium Feel Fabrics": ["Tissus haut de gamme", "Tejidos de alta gama", "Hochwertige Stoffe", "Tessuti premium", "Premium stoffen", "Tecidos premium", "أقمشة فاخرة الملمس", "高级面料", "上質な生地"],
  "Tracked Shipping": ["Livraison suivie", "Envío con seguimiento", "Versand mit Tracking", "Spedizione tracciata", "Verzending met track & trace", "Envio rastreado", "شحن مع تتبّع", "可追踪配送", "追跡配送"],
  "Easy Returns": ["Retours faciles", "Devoluciones fáciles", "Einfache Rückgabe", "Resi facili", "Eenvoudige retouren", "Devoluções fáceis", "إرجاع سهل", "轻松退货", "簡単な返品"],

  // Shop by Color
  "Shop by Color": ["Acheter par couleur", "Comprar por color", "Nach Farbe shoppen", "Acquista per colore", "Shop op kleur", "Comprar por cor", "تسوّق حسب اللون", "按颜色选购", "カラーで選ぶ"],
  "Find Your Shade": ["Trouvez votre teinte", "Encuentra tu tono", "Finde deinen Farbton", "Trova la tua tonalità", "Vind jouw kleur", "Encontre seu tom", "اكتشفي لونك", "找到你的色调", "あなたの色を見つけよう"],
  Black: ["Noir", "Negro", "Schwarz", "Nero", "Zwart", "Preto", "أسود", "黑色", "ブラック"],
  Red: ["Rouge", "Rojo", "Rot", "Rosso", "Rood", "Vermelho", "أحمر", "红色", "レッド"],
  White: ["Blanc", "Blanco", "Weiß", "Bianco", "Wit", "Branco", "أبيض", "白色", "ホワイト"],
  Pink: ["Rose", "Rosa", "Rosa", "Rosa", "Roze", "Rosa", "وردي", "粉色", "ピンク"],
  "Shop Black": ["Acheter en noir", "Comprar negro", "Schwarz shoppen", "Acquista nero", "Shop Zwart", "Comprar Preto", "تسوّق الأسود", "选购黑色", "ブラックを購入"],
  "Shop Red": ["Acheter en rouge", "Comprar rojo", "Rot shoppen", "Acquista rosso", "Shop Rood", "Comprar Vermelho", "تسوّق الأحمر", "选购红色", "レッドを購入"],
  "Shop White": ["Acheter en blanc", "Comprar blanco", "Weiß shoppen", "Acquista bianco", "Shop Wit", "Comprar Branco", "تسوّق الأبيض", "选购白色", "ホワイトを購入"],
  "Shop Pink": ["Acheter en rose", "Comprar rosa", "Rosa shoppen", "Acquista rosa", "Shop Roze", "Comprar Rosa", "تسوّق الوردي", "选购粉色", "ピンクを購入"],
  "Head to toe chic or paired with bold tones — sleek Black always makes a statement.": [
    "Total look chic ou associé à des tons audacieux — le noir élégant fait toujours sensation.",
    "De pies a cabeza chic o combinado con tonos atrevidos — el negro siempre marca la diferencia.",
    "Von Kopf bis Fuß schick oder mit kräftigen Tönen kombiniert — elegantes Schwarz fällt immer auf.",
    "Total look chic o abbinato a toni decisi — il nero elegante fa sempre la differenza.",
    "Top tot teen chic of met gedurfde tinten — strak zwart valt altijd op.",
    "Look chique dos pés à cabeça ou combinado com tons ousados — o preto sempre se destaca.",
    "أناقة من الرأس إلى القدم أو مع ألوان جريئة — الأسود الأنيق دائماً بصمة مميزة.",
    "从头到脚的时尚或搭配大胆色调 — 干练黑色总能成为焦点。",
    "頭からつま先までシックに、または大胆な色と。洗練されたブラックは常に存在感を放ちます。",
  ],
  "Bright, bold, and full of energy — Red is your go-to for standing out with confidence.": [
    "Lumineux, audacieux et plein d'énergie — le rouge pour briller avec assurance.",
    "Brillante, audaz y lleno de energía — el rojo es tu opción para destacar con confianza.",
    "Strahlend, kraftvoll und voller Energie — Rot ist deine Wahl, um selbstbewusst aufzufallen.",
    "Brillante, audace e pieno di energia — il rosso per distinguersi con sicurezza.",
    "Helder, gedurfd en vol energie — rood is jouw keuze om zelfverzekerd op te vallen.",
    "Brilhante, ousado e cheio de energia — o vermelho para se destacar com confiança.",
    "مشرق وجريء ومليء بالطاقة — الأحمر خيارك للتألق بثقة.",
    "明亮、大胆、充满活力 — 红色是自信出众的首选。",
    "明るく大胆でエネルギッシュ。レッドは自信を持って目立つための一色です。",
  ],
  "Fresh, crisp, and effortlessly versatile — White is your clean-slate essential.": [
    "Frais, net et polyvalent — le blanc est l'essentiel d'une garde-robe épurée.",
    "Fresco, nítido y versátil — el blanco es tu esencial impecable.",
    "Frisch, klar und vielseitig — Weiß ist dein zeitloses Essential.",
    "Fresco, pulito e versatile — il bianco è l'essenziale immacolato.",
    "Fris, helder en veelzijdig — wit is jouw schone basis.",
    "Fresco, limpo e versátil — o branco é seu essencial impecável.",
    "نقي ومنعش ومتعدد الاستخدامات — الأبيض هو الأساس الراقي.",
    "清新、利落、百搭 — 白色是您的必备净色单品。",
    "清潔感があり、すっきりと万能。ホワイトはあなたの定番アイテム。",
  ],
  "Playful, feminine, and fresh — Pink adds a soft pop that shapes every look.": [
    "Ludique, féminin et frais — le rose ajoute une touche douce à chaque look.",
    "Divertido, femenino y fresco — el rosa añade un toque suave que realza cada look.",
    "Verspielt, feminin und frisch — Rosa setzt einen sanften Akzent in jedem Look.",
    "Giocoso, femminile e fresco — il rosa aggiunge un tocco delicato a ogni look.",
    "Speels, vrouwelijk en fris — roze geeft elke look een zachte accent.",
    "Divertido, feminino e fresco — o rosa adiciona um toque suave a cada look.",
    "مرح وأنثوي ومنعش — الوردي يضيف لمسة ناعمة لكل إطلالة.",
    "俏皮、女性化、清新 — 粉色为每个造型增添柔和亮点。",
    "遊び心がありフェミニンで爽やか。ピンクはどんな装いにも柔らかなアクセントを。",
  ],

  // Our Story
  "Our Story": ["Notre Histoire", "Nuestra Historia", "Unsere Geschichte", "La Nostra Storia", "Ons Verhaal", "Nossa História", "قصتنا", "我们的故事", "私たちのストーリー"],
  "Not just shapewear.": ["Plus que de la lingerie sculptante.", "Más que fajas.", "Mehr als nur Shapewear.", "Più che semplice shapewear.", "Meer dan shapewear.", "Mais do que modeladores.", "أكثر من مجرد ملابس مشدّة.", "不只是塑形衣。", "シェイプウェアだけじゃない。"],

  // Journal / Edit
  Journal: ["Journal", "Diario", "Magazin", "Diario", "Magazine", "Diário", "مجلة", "日志", "ジャーナル"],
  "Styling notes, comfort rituals and everyday essentials.": [
    "Notes de style, rituels de confort et essentiels du quotidien.",
    "Notas de estilo, rituales de confort y básicos diarios.",
    "Styling-Notizen, Komfort-Rituale und Alltagsessentials.",
    "Note di stile, rituali di comfort ed essenziali quotidiani.",
    "Stijltips, comfortrituelen en dagelijkse essentials.",
    "Dicas de estilo, rituais de conforto e essenciais do dia a dia.",
    "ملاحظات تنسيق، طقوس راحة، وأساسيات يومية.",
    "穿搭笔记、舒适仪式与日常必备。",
    "スタイリングノート、心地よさのルーティン、毎日のエッセンシャル。",
  ],
  "Read More": ["Lire la suite", "Leer más", "Mehr lesen", "Leggi di più", "Lees meer", "Leia mais", "اقرأ المزيد", "阅读更多", "続きを読む"],

  // Shop the Look
  "Shop the Look": ["Acheter le look", "Comprar el look", "Den Look shoppen", "Acquista il look", "Shop de look", "Comprar o look", "تسوّقي الإطلالة", "购买整套造型", "ルックを購入"],
  "Tap to explore the pieces you love.": [
    "Touchez pour explorer les pièces que vous aimez.",
    "Toca para explorar las prendas que amas.",
    "Tippe, um deine Lieblingsteile zu entdecken.",
    "Tocca per esplorare i capi che ami.",
    "Tik om de stukken te ontdekken die jij leuk vindt.",
    "Toque para explorar as peças que você ama.",
    "اضغطي لاستكشاف القطع التي تحبينها.",
    "点击探索您喜爱的单品。",
    "タップしてお気に入りのアイテムを探そう。"
  ],
  Shapewear: ["Shapewear", "Fajas", "Shapewear", "Shapewear", "Shapewear", "Modeladores", "ملابس مشدّة", "塑形衣", "シェイプウェア"],
  Sleepwear: ["Vêtements de nuit", "Ropa de dormir", "Nachtwäsche", "Pigiameria", "Nachtkleding", "Pijamas", "ملابس نوم", "睡衣", "ナイトウェア"],
  "Soft Essentials": ["Essentiels doux", "Esenciales suaves", "Soft Essentials", "Essenziali morbidi", "Zachte essentials", "Essenciais suaves", "أساسيات ناعمة", "柔软必备", "ソフトエッセンシャル"],
  Leggings: ["Leggings", "Leggings", "Leggings", "Leggings", "Leggings", "Leggings", "ليجنز", "打底裤", "レギンス"],
  "Soft nights, slow mornings": ["Nuits douces, matins lents", "Noches suaves, mañanas lentas", "Sanfte Nächte, langsame Morgen", "Notti morbide, mattine lente", "Zachte nachten, langzame ochtenden", "Noites suaves, manhãs lentas", "ليالٍ هادئة وصباحات بطيئة", "柔和的夜晚，悠然的清晨", "やわらかな夜、ゆったりとした朝"],
  "Support made soft": ["Maintien tout en douceur", "Soporte hecho suave", "Halt mit Sanftheit", "Sostegno reso morbido", "Ondersteuning, zacht gemaakt", "Suporte feito suave", "دعم بلمسة ناعمة", "柔软的支撑", "やさしいサポート"],
  "Comfort that moves": ["Le confort qui bouge", "Comodidad que se mueve", "Komfort, der mitgeht", "Comfort che si muove", "Comfort dat meebeweegt", "Conforto que acompanha", "راحة تتحرك معك", "随你而动的舒适", "動きに寄り添う快適さ"],

  // Benefits marquee
  "Easy, Tracked 30 Day Returns": ["Retours faciles et suivis sous 30 jours", "Devoluciones fáciles y rastreadas en 30 días", "Einfache, getrackte 30-Tage-Rückgabe", "Resi facili e tracciati entro 30 giorni", "Eenvoudige retour binnen 30 dagen met tracking", "Devoluções fáceis e rastreadas em 30 dias", "إرجاع سهل ومتتبَّع خلال 30 يوماً", "30天轻松追踪退货", "簡単・追跡可能な30日間返品"],
  "Free Shipping On Orders £60+": ["Livraison offerte dès 60 £", "Envío gratis en pedidos superiores a £60", "Kostenloser Versand ab £60", "Spedizione gratuita per ordini oltre 60 £", "Gratis verzending vanaf £60", "Frete grátis em pedidos acima de £60", "شحن مجاني للطلبات فوق 60£", "订单满£60免运费", "£60以上のご注文で送料無料"],
  "Receive Your Order In 3–5 Business Days": ["Recevez votre commande en 3 à 5 jours ouvrés", "Recibe tu pedido en 3–5 días hábiles", "Erhalte deine Bestellung in 3–5 Werktagen", "Ricevi il tuo ordine in 3–5 giorni lavorativi", "Ontvang je bestelling binnen 3–5 werkdagen", "Receba seu pedido em 3–5 dias úteis", "استلم طلبك خلال 3–5 أيام عمل", "3–5个工作日内收到您的订单", "3〜5営業日でお届け"],
  "Premium Sculpting Comfort": ["Confort sculptant premium", "Comodidad modeladora premium", "Premium-Shaping-Komfort", "Comfort modellante premium", "Premium modellerend comfort", "Conforto modelador premium", "راحة منحوتة فاخرة", "高级塑形舒适", "プレミアムな引き締めコンフォート"],

  // Cart drawer
  "Your Bag": ["Votre panier", "Tu bolsa", "Dein Warenkorb", "La tua borsa", "Je tas", "A sua sacola", "حقيبتك", "您的购物袋", "カート"],
  "Your bag is empty": ["Votre panier est vide", "Tu bolsa está vacía", "Dein Warenkorb ist leer", "La tua borsa è vuota", "Je tas is leeg", "A sua sacola está vazia", "حقيبتك فارغة", "您的购物袋是空的", "カートは空です"],
  Subtotal: ["Sous-total", "Subtotal", "Zwischensumme", "Subtotale", "Subtotaal", "Subtotal", "المجموع الفرعي", "小计", "小計"],
  Delivery: ["Livraison", "Envío", "Versand", "Spedizione", "Verzending", "Envio", "التوصيل", "配送", "配送料"],
  "Total with delivery": ["Total avec livraison", "Total con envío", "Gesamt mit Versand", "Totale con spedizione", "Totaal met verzending", "Total com envio", "الإجمالي مع التوصيل", "含配送总计", "配送料込み合計"],
  Checkout: ["Paiement", "Pagar", "Zur Kasse", "Pagamento", "Afrekenen", "Finalizar compra", "إتمام الشراء", "结账", "ご購入手続きへ"],
  "Checkout securely": ["Paiement sécurisé", "Pagar de forma segura", "Sicher zur Kasse", "Pagamento sicuro", "Veilig afrekenen", "Finalizar compra com segurança", "إتمام الشراء بأمان", "安全结账", "安全にご購入手続きへ"],

  // Product page
  "Add to Cart": ["Ajouter au panier", "Añadir al carrito", "In den Warenkorb", "Aggiungi al carrello", "In winkelmand", "Adicionar ao carrinho", "أضف إلى السلة", "加入购物袋", "カートに追加"],
  "Sold Out": ["Épuisé", "Agotado", "Ausverkauft", "Esaurito", "Uitverkocht", "Esgotado", "نفد المخزون", "已售罄", "売り切れ"],
  "Adding…": ["Ajout…", "Añadiendo…", "Wird hinzugefügt…", "Aggiunta…", "Toevoegen…", "Adicionando…", "جارٍ الإضافة…", "添加中…", "追加中…"],
  "Size chart": ["Guide des tailles", "Guía de tallas", "Größentabelle", "Guida alle taglie", "Maattabel", "Guia de tamanhos", "جدول المقاسات", "尺码表", "サイズ表"],
  "Size Chart": ["Guide des tailles", "Guía de tallas", "Größentabelle", "Guida alle taglie", "Maattabel", "Guia de tamanhos", "جدول المقاسات", "尺码表", "サイズ表"],
  "Most Popular": ["Le plus populaire", "Más popular", "Beliebteste", "Più popolare", "Populairste", "Mais popular", "الأكثر شيوعًا", "最受欢迎", "一番人気"],
  "1 Unit": ["1 unité", "1 unidad", "1 Stück", "1 unità", "1 stuk", "1 unidade", "وحدة واحدة", "1件", "1個"],
  "2-Pack": ["Lot de 2", "Pack de 2", "2er-Pack", "Confezione da 2", "2-pack", "Pacote de 2", "عبوة 2", "2件装", "2個セット"],
  "Choose your savings": ["Choisissez vos économies", "Elige tu ahorro", "Wähle deine Ersparnis", "Scegli il tuo risparmio", "Kies je voordeel", "Escolha sua economia", "اختاري توفيرك", "选择您的优惠", "お得なセットを選ぶ"],
  "Choose your savings:": ["Choisissez vos économies :", "Elige tu ahorro:", "Wähle deine Ersparnis:", "Scegli il tuo risparmio:", "Kies je voordeel:", "Escolha sua economia:", "اختاري توفيرك:", "选择您的优惠：", "お得なセットを選ぶ："],
  "In Stock — Ready to Ship": ["En stock — Prêt à expédier", "En stock — Listo para enviar", "Auf Lager — Versandbereit", "Disponibile — Pronto per la spedizione", "Op voorraad — Klaar om te verzenden", "Em estoque — Pronto para enviar", "متوفر — جاهز للشحن", "现货 — 立即发货", "在庫あり — すぐ発送"],
  "Easy Exchange & Return": ["Échange et retour faciles", "Cambio y devolución fáciles", "Einfacher Umtausch & Rückgabe", "Cambio e reso facili", "Eenvoudig ruilen & retourneren", "Troca e devolução fáceis", "تبديل وإرجاع سهل", "轻松换货与退货", "簡単な交換・返品"],
  "Hassle-free process": ["Processus sans tracas", "Proceso sin complicaciones", "Unkomplizierter Ablauf", "Procedura senza complicazioni", "Probleemloos proces", "Processo sem complicações", "إجراء سهل بلا متاعب", "省心流程", "手間なしのプロセス"],
  Colour: ["Couleur", "Color", "Farbe", "Colore", "Kleur", "Cor", "اللون", "颜色", "カラー"],
  Save: ["Économisez", "Ahorra", "Spare", "Risparmi", "Bespaar", "Economize", "وفّر", "节省", "セーブ"],
  "/each": ["/pièce", "/cada uno", "/Stück", "/cad.", "/per stuk", "/cada", "/للوحدة", "/件", "/個"],
  Color: ["Couleur", "Color", "Farbe", "Colore", "Kleur", "Cor", "اللون", "颜色", "カラー"],
  Size: ["Taille", "Talla", "Größe", "Taglia", "Maat", "Tamanho", "المقاس", "尺码", "サイズ"],
  "30-Day Money Back": ["Remboursement 30 jours", "Devolución de 30 días", "30-Tage-Geld-zurück", "Rimborso 30 giorni", "30 dagen geld terug", "Reembolso em 30 dias", "استرداد خلال 30 يوماً", "30天退款保证", "30日間返金保証"],
  "Free Returns": ["Retours gratuits", "Devoluciones gratis", "Kostenlose Rückgabe", "Resi gratuiti", "Gratis retour", "Devoluções grátis", "إرجاع مجاني", "免费退货", "返品送料無料"],
  "Free Shipping": ["Livraison offerte", "Envío gratis", "Kostenloser Versand", "Spedizione gratuita", "Gratis verzending", "Frete grátis", "شحن مجاني", "免费配送", "送料無料"],
  Shipping: ["Livraison", "Envío", "Versand", "Spedizione", "Verzending", "Envio", "الشحن", "配送", "配送"],
  "Care Guide": ["Guide d'entretien", "Guía de cuidado", "Pflegehinweise", "Guida alla cura", "Verzorgingsadvies", "Guia de cuidados", "دليل العناية", "保养指南", "ケアガイド"],
  "Size & Fit": ["Taille & coupe", "Talla y ajuste", "Größe & Passform", "Taglia e vestibilità", "Maat & pasvorm", "Tamanho e caimento", "المقاس والتفصيل", "尺码与版型", "サイズ＆フィット"],
  Returns: ["Retours", "Devoluciones", "Rückgabe", "Resi", "Retouren", "Devoluções", "الإرجاع", "退货", "返品"],
  "Why You'll Love It": ["Pourquoi vous allez l'adorer", "Por qué te encantará", "Warum du es lieben wirst", "Perché lo adorerai", "Waarom je het geweldig vindt", "Por que você vai amar", "لماذا ستحبينه", "为什么你会爱上它", "気に入る理由"],
  "Back to shop": ["Retour à la boutique", "Volver a la tienda", "Zurück zum Shop", "Torna al negozio", "Terug naar de winkel", "Voltar à loja", "العودة إلى المتجر", "返回商店", "ショップに戻る"],
  "Product not found": ["Produit introuvable", "Producto no encontrado", "Produkt nicht gefunden", "Prodotto non trovato", "Product niet gevonden", "Produto não encontrado", "المنتج غير موجود", "未找到该商品", "商品が見つかりません"],

  // Footer
  "Join the Auvella List": ["Rejoignez la liste Auvella", "Únete a la lista Auvella", "Werde Teil der Auvella-Liste", "Iscriviti alla lista Auvella", "Doe mee met de Auvella-lijst", "Junte-se à lista Auvella", "انضمي إلى قائمة أوفيلا", "加入Auvella邮件列表", "Auvellaリストに登録"],
  "Get early access to new drops, private offers and comfortwear essentials designed for everyday confidence.": [
    "Accédez en avant-première aux nouveautés, offres privées et essentiels confort pensés pour votre confiance au quotidien.",
    "Accede antes que nadie a nuevos lanzamientos, ofertas privadas y básicos de comodidad para tu confianza diaria.",
    "Erhalte frühen Zugang zu Neuheiten, privaten Angeboten und Komfort-Essentials für tägliches Selbstbewusstsein.",
    "Accedi in anteprima a nuove uscite, offerte private ed essenziali comfort per la tua sicurezza quotidiana.",
    "Krijg vroege toegang tot nieuwe drops, privé-aanbiedingen en comfort-essentials voor dagelijks zelfvertrouwen.",
    "Tenha acesso antecipado a lançamentos, ofertas privadas e essenciais de conforto para sua confiança diária.",
    "احصلي على وصول مبكر للإطلاقات الجديدة والعروض الخاصة وأساسيات الراحة لثقة يومية.",
    "抢先获取新品、专属优惠和日常自信所需的舒适必备品。",
    "新作の先行案内や限定オファー、毎日の自信を支える快適な定番アイテムを最速でお届け。",
  ],
  "Email address": ["Adresse e-mail", "Correo electrónico", "E-Mail-Adresse", "Indirizzo email", "E-mailadres", "Endereço de e-mail", "البريد الإلكتروني", "电子邮箱", "メールアドレス"],
  "By subscribing you agree to receive recurring marketing messages from Auvella.": [
    "En vous abonnant, vous acceptez de recevoir des messages marketing récurrents d'Auvella.",
    "Al suscribirte aceptas recibir mensajes de marketing recurrentes de Auvella.",
    "Mit der Anmeldung erklärst du dich einverstanden, regelmäßige Marketingnachrichten von Auvella zu erhalten.",
    "Iscrivendoti accetti di ricevere messaggi di marketing ricorrenti da Auvella.",
    "Door je in te schrijven ga je akkoord met terugkerende marketingberichten van Auvella.",
    "Ao se inscrever, você concorda em receber mensagens de marketing recorrentes da Auvella.",
    "بالاشتراك أنتِ توافقين على تلقي رسائل تسويقية متكررة من أوفيلا.",
    "订阅即表示您同意接收Auvella定期发送的营销信息。",
    "ご登録いただくと、Auvellaからの定期的なマーケティングメッセージの受信に同意したことになります。",
  ],
  "Important Links": ["Liens utiles", "Enlaces importantes", "Wichtige Links", "Link importanti", "Belangrijke links", "Links importantes", "روابط مهمة", "重要链接", "重要なリンク"],
  Categories: ["Catégories", "Categorías", "Kategorien", "Categorie", "Categorieën", "Categorias", "الفئات", "分类", "カテゴリー"],
  Company: ["Société", "Empresa", "Unternehmen", "Azienda", "Bedrijf", "Empresa", "الشركة", "公司", "会社"],
  "Follow Us": ["Suivez-nous", "Síguenos", "Folge uns", "Seguici", "Volg ons", "Siga-nos", "تابعينا", "关注我们", "フォローする"],
  Instagram: ["Instagram", "Instagram", "Instagram", "Instagram", "Instagram", "Instagram", "إنستجرام", "Instagram", "Instagram"],
  TikTok: ["TikTok", "TikTok", "TikTok", "TikTok", "TikTok", "TikTok", "تيك توك", "TikTok", "TikTok"],
  Pinterest: ["Pinterest", "Pinterest", "Pinterest", "Pinterest", "Pinterest", "Pinterest", "بينترست", "Pinterest", "Pinterest"],
  Reviews: ["Avis", "Reseñas", "Bewertungen", "Recensioni", "Beoordelingen", "Avaliações", "التقييمات", "评价", "レビュー"],
  "Help Centre": ["Centre d'aide", "Centro de ayuda", "Hilfecenter", "Centro Assistenza", "Helpcentrum", "Central de Ajuda", "مركز المساعدة", "帮助中心", "ヘルプセンター"],
  FAQ: ["FAQ", "Preguntas frecuentes", "FAQ", "FAQ", "FAQ", "FAQ", "الأسئلة الشائعة", "常见问题", "よくある質問"],
  "Discount Codes": ["Codes promo", "Códigos de descuento", "Rabattcodes", "Codici sconto", "Kortingscodes", "Códigos de desconto", "أكواد الخصم", "折扣码", "割引コード"],
  "Loungewear & Sleepwear": ["Loungewear & nuit", "Loungewear y ropa de dormir", "Loungewear & Nachtwäsche", "Loungewear e pigiameria", "Loungewear & nachtkleding", "Loungewear & pijamas", "ملابس منزلية ونوم", "家居服与睡衣", "ラウンジ＆ナイトウェア"],
  "Sleep Accessories": ["Accessoires nuit", "Accesorios de dormir", "Schlaf-Accessoires", "Accessori per il sonno", "Slaapaccessoires", "Acessórios de dormir", "إكسسوارات النوم", "睡眠配件", "スリープ用品"],
  "About Us": ["À propos", "Sobre nosotros", "Über uns", "Chi siamo", "Over ons", "Sobre nós", "من نحن", "关于我们", "私たちについて"],
  "Shipping Policy": ["Politique de livraison", "Política de envío", "Versandbedingungen", "Politica di spedizione", "Verzendbeleid", "Política de envio", "سياسة الشحن", "运输政策", "配送ポリシー"],
  "Refund Policy": ["Politique de remboursement", "Política de reembolso", "Rückerstattungsrichtlinie", "Politica di rimborso", "Restitutiebeleid", "Política de reembolso", "سياسة الاسترداد", "退款政策", "返金ポリシー"],
  "Privacy Policy": ["Politique de confidentialité", "Política de privacidad", "Datenschutzrichtlinie", "Privacy Policy", "Privacybeleid", "Política de privacidade", "سياسة الخصوصية", "隐私政策", "プライバシーポリシー"],
  "Terms of Service": ["Conditions d'utilisation", "Términos del servicio", "Nutzungsbedingungen", "Termini di servizio", "Algemene voorwaarden", "Termos de serviço", "شروط الخدمة", "服务条款", "利用規約"],
  Excellent: ["Excellent", "Excelente", "Hervorragend", "Eccellente", "Uitstekend", "Excelente", "ممتاز", "卓越", "優れた"],
  "Rated by Auvella customers": ["Évalué par les clientes Auvella", "Calificado por clientes de Auvella", "Bewertet von Auvella-Kundinnen", "Valutato dalle clienti Auvella", "Beoordeeld door Auvella-klanten", "Avaliado pelos clientes Auvella", "تقييم من عميلات أوفيلا", "由Auvella顾客评分", "Auvellaのお客様による評価"],
  Privacy: ["Confidentialité", "Privacidad", "Datenschutz", "Privacy", "Privacy", "Privacidade", "الخصوصية", "隐私", "プライバシー"],
  Terms: ["Conditions", "Términos", "Bedingungen", "Termini", "Voorwaarden", "Termos", "الشروط", "条款", "利用規約"],
  "Legal notice": ["Mentions légales", "Aviso legal", "Impressum", "Note legali", "Juridische kennisgeving", "Informação legal", "إشعار قانوني", "法律声明", "法的表示"],
  Accessibility: ["Accessibilité", "Accesibilidad", "Barrierefreiheit", "Accessibilità", "Toegankelijkheid", "Acessibilidade", "إمكانية الوصول", "无障碍", "アクセシビリティ"],

  // Featured article titles
  "How to style sculptwear for everyday confidence": [
    "Comment porter la lingerie sculptante au quotidien",
    "Cómo combinar la fajas para la confianza diaria",
    "So stylst du Shapewear für tägliches Selbstbewusstsein",
    "Come abbinare lo shapewear per la fiducia di ogni giorno",
    "Hoe je shapewear stijlt voor dagelijks zelfvertrouwen",
    "Como usar shapewear para a confiança do dia a dia",
    "كيف تنسّقين ملابس الشد لثقة يومية",
    "如何搭配塑形衣，展现日常自信",
    "毎日の自信のためのシェイプウェアコーデ術",
  ],
  "From fitted basics to layered looks, discover how Auvella pieces move with your wardrobe.": [
    "Des basiques ajustés aux superpositions, découvrez comment les pièces Auvella évoluent avec votre garde-robe.",
    "Desde básicos ajustados hasta looks por capas, descubre cómo las prendas Auvella se mueven con tu armario.",
    "Von figurbetonten Basics bis Layering — entdecke, wie Auvella-Teile mit deiner Garderobe mitgehen.",
    "Dai basici aderenti ai look a strati, scopri come i capi Auvella si muovono con il tuo guardaroba.",
    "Van getailleerde basics tot gelaagde looks — ontdek hoe Auvella-stukken meebewegen met je garderobe.",
    "De básicos ajustados a looks em camadas, descubra como as peças Auvella acompanham seu guarda-roupa.",
    "من القطع الأساسية المحدّدة إلى التنسيقات الطبقية، اكتشفي كيف تتحرك قطع أوفيلا مع خزانتك.",
    "从合身基本款到叠穿造型，发现Auvella如何与您的衣橱契合。",
    "フィット感のある定番からレイヤードまで、Auvellaのピースがワードローブにどう寄り添うかをご紹介。",
  ],
  "Create a calm routine with satin sleepwear, robes and comfort-focused essentials.": [
    "Créez une routine sereine avec des nuisettes en satin, des peignoirs et des essentiels confort.",
    "Crea una rutina tranquila con ropa de dormir de satén, batas y básicos de comodidad.",
    "Gestalte eine ruhige Routine mit Satin-Nachtwäsche, Bademänteln und Komfort-Essentials.",
    "Crea una routine serena con pigiameria in raso, vestaglie ed essenziali confort.",
    "Creëer een rustige routine met satijnen nachtkleding, badjassen en comfort-essentials.",
    "Crie uma rotina calma com pijamas de cetim, robes e essenciais focados em conforto.",
    "اصنعي روتيناً هادئاً مع ملابس نوم ساتان وأرواب وأساسيات راحة.",
    "用缎面睡衣、长袍和舒适必备品打造宁静日常。",
    "サテンのナイトウェア、ローブ、心地よさを追求した定番で穏やかな時間を。",
  ],

  // Misc UI
  Previous: ["Précédent", "Anterior", "Zurück", "Precedente", "Vorige", "Anterior", "السابق", "上一个", "前へ"],
  Next: ["Suivant", "Siguiente", "Weiter", "Successivo", "Volgende", "Próximo", "التالي", "下一个", "次へ"],
  Search: ["Rechercher", "Buscar", "Suche", "Cerca", "Zoeken", "Pesquisar", "بحث", "搜索", "検索"],
  Account: ["Compte", "Cuenta", "Konto", "Account", "Account", "Conta", "الحساب", "账户", "アカウント"],
  Cart: ["Panier", "Carrito", "Warenkorb", "Carrello", "Winkelmand", "Carrinho", "السلة", "购物袋", "カート"],
  Menu: ["Menu", "Menú", "Menü", "Menu", "Menu", "Menu", "القائمة", "菜单", "メニュー"],
  Remove: ["Retirer", "Eliminar", "Entfernen", "Rimuovi", "Verwijderen", "Remover", "إزالة", "移除", "削除"],

  // v276: "Why Auvella?" on the Long Sleeve page (components/site/HemTable).
  // \u200b: a place where a Chinese or Japanese line may end (.hem-table in styles.css).
  "Why Auvella?": ["Pourquoi Auvella\u00a0?", "¿Por qué Auvella?", "Warum Auvella?", "Perché Auvella?", "Waarom Auvella?", "Por que Auvella?", "لماذا أوفيلا؟", "为什么选择 Auvella？", "なぜAuvella？"],
  "It’s not you.": ["Ce n’est pas vous.", "No eres tú.", "Es liegt nicht an dir.", "Non sei tu.", "Het ligt niet aan jou.", "Não é você.", "العيب ليس فيكِ،", "不是您的问题，", "あなたのせいじゃない。"],
  "It’s the hem.": ["C’est l’ourlet.", "Es el dobladillo.", "Es liegt am Saum.", "È l’orlo.", "Het is de zoom.", "É a barra da blusa.", "بل في طرف البلوزة.", "是下摆的问题。", "裾のせい。"],
  "Ordinary tops end in a hem that can work its way out. Ours is one piece and carries on under your waistband. Nothing to tuck in.": [
    "Un haut ordinaire se termine par un ourlet qui peut finir par ressortir. Le nôtre est d’une seule pièce et continue sous votre ceinture. Rien à rentrer.",
    "Los tops normales acaban en un dobladillo que puede salirse. El nuestro es de una sola pieza y sigue por debajo de la cinturilla. Nada que remeter.",
    "Normale Oberteile enden mit einem Saum, der herausrutschen kann. Unseres ist aus einem Stück und geht unter dem Bund weiter. Nichts zum Reinstecken.",
    "I top normali finiscono con un orlo che può uscire. Il nostro è in un unico pezzo e continua sotto la cintura. Niente da infilare dentro.",
    "Gewone tops eindigen in een zoom die eruit kan kruipen. De onze is uit één stuk en loopt door onder je tailleband. Niets om in te stoppen.",
    "Blusas comuns terminam numa barra que pode escapar do cós. A nossa é uma peça só e continua por baixo dele. Nada para colocar para dentro.",
    "البلوزات العادية تنتهي بطرف قد يخرج من مكانه. أما البودي سوت لدينا فقطعة واحدة تمتد تحت خصر البنطال أو التنورة. لا شيء تحتاجين إلى إدخاله.",
    "普通上衣的下摆可能会慢慢跑出来。我们的是连体式，一直延伸到腰头以下。无需塞进去。",
    "普通のトップスには裾があり、だんだん出てくることがあります。Auvellaは一体型で、ウエストの下まで続いています。タックインする必要はありません。",
  ],
  "Auvella bodysuit": ["Body Auvella", "Body Auvella", "Auvella-Body", "Body Auvella", "Auvella-bodysuit", "Bodysuit Auvella", "بودي سوت أوفيلا", "Auvella 紧身衣", "Auvella ボディスーツ"],
  "A top you tuck in": ["Un haut à rentrer", "Un top metido por dentro", "Oberteil zum Reinstecken", "Un top da infilare dentro", "Een top die je instopt", "Blusa de colocar para dentro", "بلوزة تُدخلينها في البنطال", "要往里塞的\u200b上衣", "タックインする\u200bトップス"],
  "Reaching up": ["Bras en l’air", "Brazos arriba", "Arme hoch", "Braccia in alto", "Armen omhoog", "Braços para cima", "رفع الذراعين", "伸手\u200b够高处", "手を伸ばす"],
  "No hem to pull down": ["Aucun ourlet à tirer", "Sin dobladillo que bajar", "Kein Saum zum Runterziehen", "Nessun orlo da tirare giù", "Geen zoom om omlaag te trekken", "Nada para puxar para baixo", "لا طرف تشدّينه للأسفل", "没有下摆\u200b要往下拉", "直す裾がない"],
  "One hand on your hem?": ["Une main sur l’ourlet\u00a0?", "¿Una mano en el dobladillo?", "Eine Hand am Saum?", "Una mano sull’orlo?", "Eén hand aan je zoom?", "Uma mão na barra da blusa?", "يد على طرف البلوزة؟", "一只手\u200b拉着下摆？", "片手は裾に？"],
  "Fitted skirt": ["Jupe moulante", "Falda ajustada", "Enger Rock", "Gonna aderente", "Strakke rok", "Saia justa", "تنورة ضيقة", "修身\u200b半身裙", "タイトな\u200bスカート"],
  "Nothing bunched up underneath": ["Aucun pli dessous", "Nada arrugado debajo", "Nichts bauscht sich darunter", "Niente di arricciato sotto", "Geen prop stof eronder", "Nada embolado por baixo", "لا شيء متكدّس تحتها", "里面没有堆成\u200b一团的布料", "中がもたつかない"],
  "Bunched up underneath?": ["Des plis dessous\u00a0?", "¿Arrugado por debajo?", "Bauscht es sich darunter?", "Tutto arricciato sotto?", "Een prop stof eronder?", "Embolado por baixo?", "قماش متكدّس تحتها؟", "里面堆成\u200b一团？", "中がもたつく？"],
  "Blazer off": ["Blazer enlevé", "Fuera el blazer", "Blazer aus", "Via il blazer", "Blazer uit", "Tirar o blazer", "خلع البليزر", "脱掉西装", "ブレザーを\u200b脱ぐ"],
  "Just take it off": ["On l’enlève, c’est tout", "Quítatelo y ya está", "Einfach ausziehen", "Toglilo e basta", "Gewoon uittrekken", "É só tirar", "اخلعيه ببساطة", "直接脱就好", "そのまま\u200b脱ぐだけ"],
  "Still in at the back?": ["Toujours en place derrière\u00a0?", "¿Sigue en su sitio por detrás?", "Sitzt hinten noch alles?", "Dietro è ancora a posto?", "Zit het achter nog goed?", "Atrás ainda está no lugar?", "ما زالت في مكانها من الخلف؟", "后摆还\u200b塞着吗？", "後ろの裾、出てない？"],
  "Not just jeans": ["Pas qu’en jean", "No solo jeans", "Nicht nur Jeans", "Non solo jeans", "Niet alleen jeans", "Não só jeans", "ليس الجينز فقط", "不只配\u200b牛仔裤", "デニムだけ\u200bじゃない"],
  "Suit, skirt, joggers, night out": ["Tailleur, jupe, jogging, soirée", "Traje, falda, joggers, fiesta", "Anzug, Rock, Jogger, Ausgehen", "Tailleur, gonna, joggers, serata", "Pak, rok, joggingbroek, avondje uit", "Terninho, saia, jogger, balada", "بدلة، تنورة، جوغر، سهرة", "西装、半身裙、卫裤、晚上外出", "スーツ、スカート、ジョガー、夜のお出かけ"],
  "The same, plus the tucking": ["Pareil, mais à rentrer", "Lo mismo, pero remetiendo", "Dasselbe, plus Reinstecken", "Lo stesso, ma da infilare dentro", "Hetzelfde, plus instoppen", "O mesmo, mas arrumando a blusa", "نفسها، مع إدخال البلوزة", "一样，还得塞衣摆", "同じ、でも\u200bタックインが\u200b必要"],
  "Tucks by lunch": ["Réajusté avant midi", "Ajustes antes de comer", "Reinstecken bis mittags", "Risistemato prima di pranzo", "Instoppen tot de lunch", "Ajustes até o almoço", "مرات تعديل البلوزة قبل الغداء", "午饭前\u200b塞几次", "昼までに\u200b直す回数"],
  Zero: ["Zéro", "Cero", "Null", "Zero", "Nul", "Zero", "صفر", "零", "ゼロ"],
  "Lost count?": ["Vous ne comptez plus\u00a0?", "¿Has perdido la cuenta?", "Aufgehört zu zählen?", "Hai perso il conto?", "De tel kwijt?", "Perdeu a conta?", "فقدتِ العدّ؟", "数不清了？", "もう\u200b数えきれない？"],
  "Pictures made by us to show the difference. Not customer photos.": [
    "Images créées par nous pour montrer la différence. Ce ne sont pas des photos de clientes.",
    "Imágenes hechas por nosotros para mostrar la diferencia. No son fotos de clientas.",
    "Bilder von uns erstellt, um den Unterschied zu zeigen. Keine Kundenfotos.",
    "Immagini create da noi per mostrare la differenza. Non sono foto di clienti.",
    "Beelden door ons gemaakt om het verschil te laten zien. Geen foto’s van klanten.",
    "Imagens feitas por nós para mostrar a diferença. Não são fotos de clientes.",
    "صور من إعدادنا لتوضيح الفرق. ليست صوراً لزبونات.",
    "图片由我们制作，用于展示差别，并非顾客照片。",
    "違いをお見せするために当店が作成した画像です。お客様の写真ではありません。",
  ],
  "If your tops stay tucked in all day, you don’t need this one. And yes, the loo takes a moment longer.": [
    "Si vos hauts restent rentrés toute la journée, vous n’avez pas besoin de celui-ci. Et oui, aux toilettes, ça prend un peu plus de temps.",
    "Si tus tops se quedan en su sitio todo el día, este no te hace falta. Y sí, en el baño se tarda un poco más.",
    "Wenn deine Oberteile den ganzen Tag drinbleiben, brauchst du dieses hier nicht. Und ja, auf der Toilette dauert es einen Moment länger.",
    "Se i tuoi top restano dentro tutto il giorno, questo non ti serve. E sì, in bagno ci vuole un attimo in più.",
    "Als je tops de hele dag ingestopt blijven, heb je deze niet nodig. En ja, op de wc duurt het iets langer.",
    "Se suas blusas ficam no lugar o dia todo, você não precisa desta. E sim, no banheiro demora um pouquinho mais.",
    "إذا كانت بلوزاتك تبقى في مكانها طوال اليوم، فلستِ بحاجة إلى هذه. ونعم، استخدام الحمّام يستغرق وقتاً أطول قليلاً.",
    "如果您的上衣一整天都不会跑出来，那您并不需要这件。而且说实话，上洗手间会多花一点时间。",
    "トップスの裾が一日ずっと出てこないなら、これは必要ありません。たしかに、お手洗いはいつもより少しだけ時間がかかります。",
  ],
  "Not sure? You have 30 days to send it back. You pay the return postage, unless it’s faulty or wrong. And a real person answers your emails within 24 hours.": [
    "Vous hésitez\u00a0? Vous avez 30 jours pour le renvoyer. Les frais de retour sont à votre charge, sauf si l’article est défectueux ou si ce n’est pas le bon. Et une vraie personne répond à vos e-mails sous 24 heures.",
    "¿No lo tienes claro? Tienes 30 días para devolverlo. Los gastos de devolución corren de tu cuenta, salvo que esté defectuoso o no sea el correcto. Y una persona de verdad responde a tus correos en 24 horas.",
    "Nicht sicher? Du hast 30 Tage Zeit, es zurückzuschicken. Das Rückporto zahlst du, außer der Artikel ist fehlerhaft oder es ist der falsche. Und ein echter Mensch beantwortet deine E-Mails innerhalb von 24 Stunden.",
    "Non sei sicura? Hai 30 giorni per restituirlo. Le spese di reso sono a tuo carico, a meno che non sia difettoso o sbagliato. E una persona vera risponde alle tue email entro 24 ore.",
    "Twijfel je? Je hebt 30 dagen om hem terug te sturen. Je betaalt de retourkosten, tenzij het artikel defect of verkeerd is. En een echt persoon beantwoordt je e-mails binnen 24 uur.",
    "Em dúvida? Você tem 30 dias para devolver. O frete da devolução é por sua conta, a menos que a peça tenha defeito ou venha errada. E uma pessoa de verdade responde aos seus e-mails em até 24 horas.",
    "غير متأكدة؟ لديكِ 30 يوماً لإعادتها. تدفعين تكلفة شحن الإرجاع، إلا إذا كانت القطعة معيبة أو غير التي طلبتِها. ويردّ شخص حقيقي على رسائلك الإلكترونية خلال 24 ساعة.",
    "还不确定？您有30天时间退回。退货邮费由您承担，除非商品有瑕疵或发错货。并且会有真人在24小时内回复您的邮件。",
    "迷っていますか？30日以内なら返品できます。返送料はお客様のご負担ですが、不良品や誤配送の場合は当店が負担します。メールには実際のスタッフが24時間以内にお返事します。",
  ],
  "Black long sleeve bodysuit from behind, flat at the waistband of blue jeans": [
    "Body noir à manches longues vu de dos, bien plat à la ceinture d’un jean bleu",
    "Body negro de manga larga visto por detrás, liso en la cinturilla de unos vaqueros azules",
    "Schwarzer Langarm-Body von hinten, glatt am Bund einer blauen Jeans",
    "Body nero a maniche lunghe visto da dietro, liscio alla vita dei jeans blu",
    "Zwarte bodysuit met lange mouwen van achteren, glad bij de tailleband van een blauwe jeans",
    "Bodysuit preto de manga longa visto de costas, liso no cós da calça jeans azul",
    "بودي سوت أسود بأكمام طويلة من الخلف، مستوٍ عند خصر بنطال جينز أزرق",
    "黑色长袖紧身衣背面，在蓝色牛仔裤腰头处平整服帖",
    "黒の長袖ボディスーツの後ろ姿。ブルージーンズのウエストですっきり平ら",
  ],
  "Cream blouse from behind, its back hem hanging out over blue jeans": [
    "Blouse crème vue de dos, l’ourlet arrière sorti par-dessus un jean bleu",
    "Blusa color crema vista por detrás, con el dobladillo de atrás por fuera de unos vaqueros azules",
    "Cremefarbene Bluse von hinten, der hintere Saum hängt über der blauen Jeans",
    "Blusa color crema vista da dietro, con l’orlo posteriore fuori dai jeans blu",
    "Crèmekleurige blouse van achteren, de achterzoom hangt over een blauwe jeans",
    "Blusa creme vista de costas, com a barra de trás para fora da calça jeans azul",
    "بلوزة كريمية من الخلف، وطرفها الخلفي خارج فوق بنطال جينز أزرق",
    "米白色衬衫背面，后下摆露在蓝色牛仔裤外",
    "クリーム色のブラウスの後ろ姿。後ろの裾がブルージーンズの上に出ている",
  ],
};

const SOURCE_BY_TRANSLATION = new Map<string, string>();

// Pass 1: register every English key as itself so an English label is never
// rewritten to another English key just because it happens to be a translation
// of that key in another language (e.g. "Robes" is French for "Dresses" but is
// also its own English category on this site).
for (const english of Object.keys(DICT)) {
  SOURCE_BY_TRANSLATION.set(english.trim(), english.trim());
}

// Pass 2: register translations, without overwriting English keys.
for (const [english, translations] of Object.entries(DICT)) {
  translations.forEach((translation) => {
    const key = translation.trim();
    if (!SOURCE_BY_TRANSLATION.has(key)) {
      SOURCE_BY_TRANSLATION.set(key, english.trim());
    }
  });
}


export function getEnglishSource(text: string): string | null {
  return SOURCE_BY_TRANSLATION.get(text.trim()) ?? null;
}

export function translate(text: string, lang: LanguageCode): string {
  if (lang === "en") return text;
  const idx = ORDER.indexOf(lang);
  if (idx < 0) return text;
  const entry = DICT[text.trim()];
  if (!entry) return text;
  return entry[idx] ?? text;
}

export function hasTranslation(text: string): boolean {
  return Object.prototype.hasOwnProperty.call(DICT, text.trim());
}
