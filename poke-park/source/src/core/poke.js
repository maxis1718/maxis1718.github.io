// Roster + runtime image loading + in-browser pixelation (images are fetched at runtime, not bundled).
// color: PokeAPI species colour; group: look-alike group (never offered together early on).
export const ROSTER = [
  { id: 25, name: '皮卡丘', color: 'yellow', group: 'mouse', fav: 1 },
  { id: 1, name: '妙蛙種子', color: 'green', group: 'bulba', fav: 1 },
  { id: 4, name: '小火龍', color: 'red', group: 'char', fav: 1 },
  { id: 7, name: '傑尼龜', color: 'blue', group: 'squirt', fav: 1 },
  { id: 393, name: '波加曼', color: 'blue', group: 'piplup', fav: 1 },
  { id: 235, name: '圖圖犬', color: 'white', fav: 1 },
  { id: 702, name: '咚咚鼠', color: 'yellow', group: 'mouse', fav: 1 },
  { id: 133, name: '伊布', color: 'brown', group: 'eevee' },
  { id: 700, name: '仙子伊布', color: 'pink', group: 'eevee' },
  { id: 39, name: '胖丁', color: 'pink', group: 'jiggly' },
  { id: 54, name: '可達鴨', color: 'yellow', group: 'psyduck' },
  { id: 143, name: '卡比獸', color: 'black', group: 'snorlax' },
  { id: 172, name: '皮丘', color: 'yellow', group: 'mouse' },
  { id: 52, name: '喵喵', color: 'yellow', group: 'meowth' },
  { id: 132, name: '百變怪', color: 'purple' },
  { id: 79, name: '呆呆獸', color: 'pink', group: 'slow' },
  { id: 129, name: '鯉魚王', color: 'red' },
  { id: 151, name: '夢幻', color: 'pink' },
  { id: 722, name: '木木梟', color: 'brown', group: 'rowlet' },
  { id: 906, name: '新葉喵', color: 'green', group: 'sprig' },
  { id: 909, name: '呆火鱷', color: 'red' },
  { id: 912, name: '潤水鴨', color: 'white', group: 'quaxly' },
  { id: 417, name: '帕奇利茲', color: 'white', group: 'mouse' },
  { id: 175, name: '波克比', color: 'white', group: 'toge' },
  { id: 427, name: '捲捲耳', color: 'brown', group: 'buneary' },
  { id: 37, name: '六尾', color: 'brown', group: 'vulpix' },
  { id: 194, name: '烏波', color: 'blue', group: 'wooper' },
  { id: 183, name: '瑪力露', color: 'blue', group: 'marill' },
  { id: 921, name: '布撥', color: 'yellow', group: 'mouse' },
  { id: 158, name: '小鋸鱷', color: 'blue' },
  { id: 155, name: '火球鼠', color: 'yellow', group: 'cynda' },
  { id: 152, name: '菊草葉', color: 'green', group: 'chiko' },
  { id: 650, name: '哈力栗', color: 'green' },
  { id: 653, name: '火狐狸', color: 'red', group: 'fenn' },
  { id: 656, name: '呱呱泡蛙', color: 'blue', group: 'froakie' },
  { id: 810, name: '敲音猴', color: 'green', group: 'grookey' },
  { id: 813, name: '炎兔兒', color: 'white', group: 'scorbunny' },
  { id: 816, name: '淚眼蜥', color: 'blue', group: 'sobble' },
  { id: 390, name: '小火焰猴', color: 'brown', group: 'chimchar' },
  { id: 387, name: '草苗龜', color: 'green', group: 'turtwig' },
  { id: 3, name: '妙蛙花', color: 'green', group: 'bulba' },
  { id: 6, name: '噴火龍', color: 'red', group: 'char' },
  { id: 9, name: '水箭龜', color: 'blue', group: 'squirt' },
  { id: 26, name: '雷丘', color: 'yellow', group: 'mouse' },
  { id: 35, name: '皮皮', color: 'pink', group: 'clefairy' },
  { id: 43, name: '走路草', color: 'blue', group: 'oddish' },
  { id: 50, name: '地鼠', color: 'brown' },
  { id: 58, name: '卡蒂狗', color: 'brown', group: 'growl' },
  { id: 60, name: '蚊香蝌蚪', color: 'blue', group: 'poli' },
  { id: 63, name: '凱西', color: 'brown' },
  { id: 74, name: '小拳石', color: 'brown' },
  { id: 77, name: '小火馬', color: 'yellow', group: 'ponyta' },
  { id: 81, name: '小磁怪', color: 'gray' },
  { id: 98, name: '大鉗蟹', color: 'red' },
  { id: 100, name: '霹靂電球', color: 'red' },
  { id: 113, name: '吉利蛋', color: 'pink', group: 'chansey' },
  { id: 116, name: '墨海馬', color: 'blue' },
  { id: 118, name: '角金魚', color: 'red' },
  { id: 120, name: '海星星', color: 'brown', group: 'star' },
  { id: 131, name: '拉普拉斯', color: 'blue' },
  { id: 134, name: '水伊布', color: 'blue', group: 'eevee' },
  { id: 135, name: '雷伊布', color: 'yellow', group: 'eevee' },
  { id: 136, name: '火伊布', color: 'red', group: 'eevee' },
  { id: 137, name: '多邊獸', color: 'pink' },
  { id: 138, name: '菊石獸', color: 'blue' },
  { id: 147, name: '迷你龍', color: 'blue', group: 'dratini' },
  { id: 149, name: '快龍', color: 'brown', group: 'dratini' },
  { id: 16, name: '波波', color: 'brown' },
  { id: 19, name: '小拉達', color: 'purple' },
  { id: 27, name: '穿山鼠', color: 'yellow' },
  { id: 46, name: '派拉斯', color: 'red' },
  { id: 69, name: '喇叭芽', color: 'green' },
  { id: 86, name: '小海獅', color: 'white' },
  { id: 104, name: '卡拉卡拉', color: 'brown' },
  { id: 128, name: '肯泰羅', color: 'brown' },
  { id: 94, name: '耿鬼', color: 'purple' },
  { id: 161, name: '尾立', color: 'brown' },
  { id: 163, name: '咕咕', color: 'brown' },
  { id: 170, name: '燈籠魚', color: 'blue' },
  { id: 173, name: '皮寶寶', color: 'pink', group: 'clefairy' },
  { id: 174, name: '寶寶丁', color: 'pink', group: 'jiggly' },
  { id: 179, name: '咩利羊', color: 'white', group: 'mareep' },
  { id: 187, name: '毽子草', color: 'pink', group: 'hoppip' },
  { id: 190, name: '長尾怪手', color: 'purple' },
  { id: 196, name: '太陽伊布', color: 'purple', group: 'eevee' },
  { id: 197, name: '月亮伊布', color: 'black', group: 'eevee' },
  { id: 202, name: '果然翁', color: 'blue', group: 'wobb' },
  { id: 216, name: '熊寶寶', color: 'brown' },
  { id: 225, name: '信使鳥', color: 'red' },
  { id: 251, name: '時拉比', color: 'green' },
  { id: 252, name: '木守宮', color: 'green', group: 'treecko' },
  { id: 255, name: '火稚雞', color: 'red', group: 'torchic' },
  { id: 258, name: '水躍魚', color: 'blue', group: 'mudkip' },
  { id: 263, name: '蛇紋熊', color: 'brown' },
  { id: 280, name: '拉魯拉絲', color: 'white', group: 'ralts' },
  { id: 300, name: '向尾喵', color: 'pink', group: 'skitty' },
  { id: 311, name: '正電拍拍', color: 'yellow', group: 'mouse' },
  { id: 312, name: '負電拍拍', color: 'yellow', group: 'mouse' },
  { id: 333, name: '青綿鳥', color: 'blue', group: 'swablu' },
  { id: 351, name: '飄浮泡泡', color: 'gray' },
  { id: 363, name: '海豹球', color: 'blue' },
  { id: 385, name: '基拉祈', color: 'yellow' },
  { id: 399, name: '大牙狸', color: 'brown', group: 'bidoof' },
  { id: 403, name: '小貓怪', color: 'blue', group: 'shinx' },
  { id: 418, name: '泳圈鼬', color: 'brown', group: 'buizel' },
  { id: 425, name: '飄飄球', color: 'purple' },
  { id: 433, name: '鈴鐺響', color: 'yellow', group: 'chime' },
  { id: 443, name: '圓陸鯊', color: 'blue' },
  { id: 447, name: '利歐路', color: 'blue', group: 'riolu' },
  { id: 448, name: '路卡利歐', color: 'blue', group: 'riolu' },
  { id: 470, name: '葉伊布', color: 'green', group: 'eevee' },
  { id: 471, name: '冰伊布', color: 'blue', group: 'eevee' },
  { id: 492, name: '謝米', color: 'green' },
  { id: 495, name: '藤藤蛇', color: 'green', group: 'snivy' },
  { id: 498, name: '暖暖豬', color: 'red', group: 'tepig' },
  { id: 501, name: '水水獺', color: 'blue', group: 'oshawott' },
  { id: 509, name: '扒手貓', color: 'purple' },
  { id: 517, name: '食夢夢', color: 'pink' },
  { id: 531, name: '差不多娃娃', color: 'pink' },
  { id: 572, name: '泡沫栗鼠', color: 'gray', group: 'minc' },
  { id: 587, name: '電飛鼠', color: 'white', group: 'mouse' },
  { id: 661, name: '小箭雀', color: 'red' },
  { id: 669, name: '花蓓蓓', color: 'white', group: 'flabebe' },
  { id: 674, name: '頑皮熊貓', color: 'white' },
  { id: 677, name: '妙喵', color: 'gray' },
  { id: 725, name: '火斑喵', color: 'red', group: 'litten' },
  { id: 728, name: '球球海獅', color: 'blue', group: 'popplio' },
  { id: 731, name: '小篤兒', color: 'black', group: 'pikipek' },
  { id: 742, name: '萌虻', color: 'yellow', group: 'cutiefly' },
  { id: 744, name: '岩狗狗', color: 'brown', group: 'rockruff' },
  { id: 755, name: '睡睡菇', color: 'purple' },
  { id: 777, name: '托戈德瑪爾', color: 'gray', group: 'mouse' },
  { id: 778, name: '謎擬Ｑ', color: 'yellow' },
  { id: 789, name: '科斯莫古', color: 'blue' },
  { id: 819, name: '貪心栗鼠', color: 'brown', group: 'skwovet' },
  { id: 831, name: '毛辮羊', color: 'white' },
  { id: 845, name: '古月鳥', color: 'blue' },
  { id: 848, name: '毒電嬰', color: 'purple' },
  { id: 872, name: '雪吞蟲', color: 'white', group: 'snom' },
  { id: 877, name: '莫魯貝可', color: 'yellow', group: 'mouse' },
  { id: 915, name: '愛吃豚', color: 'gray' },
  { id: 926, name: '狗仔包', color: 'yellow', group: 'fidough' },
  { id: 957, name: '小鍛匠', color: 'pink', group: 'tinka' },
  { id: 940, name: '電海燕', color: 'black', group: 'wattrel' },
  // --- expansion (gens 1-9) ---
  { id: 2, name: '妙蛙草', color: 'green', group: 'bulba' },
  { id: 5, name: '火恐龍', color: 'red', group: 'char' },
  { id: 8, name: '卡咪龜', color: 'blue', group: 'squirt' },
  { id: 36, name: '皮可西', color: 'pink', group: 'clefairy' },
  { id: 38, name: '九尾', color: 'yellow', group: 'vulpix' },
  { id: 40, name: '胖可丁', color: 'pink', group: 'jiggly' },
  { id: 53, name: '貓老大', color: 'yellow', group: 'meowth' },
  { id: 55, name: '哥達鴨', color: 'blue', group: 'psyduck' },
  { id: 59, name: '風速狗', color: 'brown', group: 'growl' },
  { id: 78, name: '烈焰馬', color: 'yellow', group: 'ponyta' },
  { id: 80, name: '呆殼獸', color: 'pink', group: 'slow' },
  { id: 121, name: '寶石海星', color: 'purple', group: 'star' },
  { id: 125, name: '電擊獸', color: 'yellow', group: 'elec' },
  { id: 126, name: '鴨嘴火獸', color: 'red', group: 'magmar' },
  { id: 144, name: '急凍鳥', color: 'blue' },
  { id: 145, name: '閃電鳥', color: 'yellow' },
  { id: 146, name: '火焰鳥', color: 'yellow' },
  { id: 148, name: '哈克龍', color: 'blue', group: 'dratini' },
  { id: 150, name: '超夢', color: 'purple' },
  { id: 154, name: '大竺葵', color: 'green', group: 'chiko' },
  { id: 157, name: '火爆獸', color: 'yellow', group: 'cynda' },
  { id: 165, name: '芭瓢蟲', color: 'red' },
  { id: 176, name: '波克基古', color: 'white', group: 'toge' },
  { id: 181, name: '電龍', color: 'yellow', group: 'mareep' },
  { id: 182, name: '美麗花', color: 'green', group: 'oddish' },
  { id: 184, name: '瑪力露麗', color: 'blue', group: 'marill' },
  { id: 185, name: '樹才怪', color: 'brown', group: 'sudo' },
  { id: 186, name: '蚊香蛙皇', color: 'green', group: 'poli' },
  { id: 189, name: '毽子棉', color: 'blue', group: 'hoppip' },
  { id: 195, name: '沼王', color: 'blue', group: 'wooper' },
  { id: 220, name: '小山豬', color: 'brown', group: 'swinub' },
  { id: 231, name: '小小象', color: 'blue', group: 'phanpy' },
  { id: 232, name: '頓甲', color: 'gray', group: 'phanpy' },
  { id: 241, name: '大奶罐', color: 'pink', group: 'miltank' },
  { id: 242, name: '幸福蛋', color: 'pink', group: 'chansey' },
  { id: 243, name: '雷公', color: 'yellow' },
  { id: 244, name: '炎帝', color: 'brown' },
  { id: 245, name: '水君', color: 'blue' },
  { id: 249, name: '洛奇亞', color: 'white' },
  { id: 250, name: '鳳王', color: 'red' },
  { id: 254, name: '蜥蜴王', color: 'green', group: 'treecko' },
  { id: 257, name: '火焰雞', color: 'red', group: 'torchic' },
  { id: 260, name: '巨沼怪', color: 'blue', group: 'mudkip' },
  { id: 272, name: '樂天河童', color: 'green', group: 'lotad' },
  { id: 282, name: '沙奈朵', color: 'white', group: 'ralts' },
  { id: 285, name: '蘑蘑菇', color: 'brown' },
  { id: 287, name: '懶人獺', color: 'brown' },
  { id: 298, name: '露力麗', color: 'blue', group: 'marill' },
  { id: 301, name: '優雅貓', color: 'purple', group: 'skitty' },
  { id: 315, name: '毒薔薇', color: 'green' },
  { id: 320, name: '吼吼鯨', color: 'blue' },
  { id: 327, name: '晃晃斑', color: 'brown' },
  { id: 334, name: '七夕青鳥', color: 'blue', group: 'swablu' },
  { id: 350, name: '美納斯', color: 'pink', group: 'feebas' },
  { id: 352, name: '變隱龍', color: 'green' },
  { id: 358, name: '風鈴鈴', color: 'blue', group: 'chime' },
  { id: 360, name: '小果然', color: 'blue', group: 'wobb' },
  { id: 380, name: '拉帝亞斯', color: 'red', group: 'lati' },
  { id: 381, name: '拉帝歐斯', color: 'blue', group: 'lati' },
  { id: 382, name: '蓋歐卡', color: 'blue' },
  { id: 383, name: '固拉多', color: 'red' },
  { id: 384, name: '烈空坐', color: 'green' },
  { id: 389, name: '土台龜', color: 'green', group: 'turtwig' },
  { id: 392, name: '烈焰猴', color: 'brown', group: 'chimchar' },
  { id: 395, name: '帝王拿波', color: 'blue', group: 'piplup' },
  { id: 396, name: '姆克兒', color: 'brown' },
  { id: 400, name: '大尾狸', color: 'brown', group: 'bidoof' },
  { id: 405, name: '倫琴貓', color: 'blue', group: 'shinx' },
  { id: 406, name: '含羞苞', color: 'green' },
  { id: 415, name: '三蜜蜂', color: 'yellow' },
  { id: 419, name: '浮潛鼬', color: 'brown', group: 'buizel' },
  { id: 421, name: '櫻花兒', color: 'purple', group: 'cherubi' },
  { id: 428, name: '長耳兔', color: 'brown', group: 'buneary' },
  { id: 440, name: '小福蛋', color: 'pink', group: 'chansey' },
  { id: 446, name: '小卡比獸', color: 'black', group: 'snorlax' },
  { id: 468, name: '波克基斯', color: 'white', group: 'toge' },
  { id: 479, name: '洛托姆', color: 'red' },
  { id: 480, name: '由克希', color: 'yellow', group: 'lake' },
  { id: 481, name: '艾姆利多', color: 'pink', group: 'lake' },
  { id: 482, name: '亞克諾姆', color: 'blue', group: 'lake' },
  { id: 483, name: '帝牙盧卡', color: 'white' },
  { id: 484, name: '帕路奇亞', color: 'purple' },
  { id: 489, name: '霏歐納', color: 'blue', group: 'manaphy' },
  { id: 490, name: '瑪納霏', color: 'blue', group: 'manaphy' },
  { id: 493, name: '阿爾宙斯', color: 'white' },
  { id: 494, name: '比克提尼', color: 'yellow' },
  { id: 497, name: '君主蛇', color: 'green', group: 'snivy' },
  { id: 500, name: '炎武王', color: 'red', group: 'tepig' },
  { id: 503, name: '大劍鬼', color: 'blue', group: 'oshawott' },
  { id: 511, name: '花椰猴', color: 'green', group: 'monkey' },
  { id: 513, name: '爆香猴', color: 'red', group: 'monkey' },
  { id: 515, name: '冷水猴', color: 'blue', group: 'monkey' },
  { id: 527, name: '滾滾蝙蝠', color: 'blue' },
  { id: 546, name: '木棉球', color: 'green' },
  { id: 548, name: '百合根娃娃', color: 'green' },
  { id: 554, name: '火紅不倒翁', color: 'red' },
  { id: 570, name: '索羅亞', color: 'gray', group: 'zorua' },
  { id: 573, name: '奇諾栗鼠', color: 'gray', group: 'minc' },
  { id: 595, name: '電電蟲', color: 'yellow' },
  { id: 607, name: '燭光靈', color: 'white' },
  { id: 610, name: '牙牙', color: 'green' },
  { id: 613, name: '噴嚏熊', color: 'white' },
  { id: 637, name: '火神蛾', color: 'white', group: 'larvesta' },
  { id: 643, name: '萊希拉姆', color: 'white' },
  { id: 644, name: '捷克羅姆', color: 'black' },
  { id: 648, name: '美洛耶塔', color: 'white' },
  { id: 655, name: '妖火紅狐', color: 'red', group: 'fenn' },
  { id: 658, name: '甲賀忍蛙', color: 'blue', group: 'froakie' },
  { id: 659, name: '掘掘兔', color: 'brown' },
  { id: 666, name: '彩粉蝶', color: 'white', group: 'viv' },
  { id: 667, name: '小獅獅', color: 'brown', group: 'litleo' },
  { id: 668, name: '火炎獅', color: 'brown', group: 'litleo' },
  { id: 670, name: '花葉蒂', color: 'white', group: 'flabebe' },
  { id: 671, name: '花潔夫人', color: 'white', group: 'flabebe' },
  { id: 684, name: '綿綿泡芙', color: 'white' },
  { id: 704, name: '黏黏寶', color: 'purple' },
  { id: 710, name: '南瓜精', color: 'brown' },
  { id: 716, name: '哲爾尼亞斯', color: 'blue' },
  { id: 719, name: '蒂安希', color: 'pink' },
  { id: 720, name: '胡帕', color: 'purple' },
  { id: 724, name: '狙射樹梟', color: 'brown', group: 'rowlet' },
  { id: 727, name: '熾焰咆哮虎', color: 'red', group: 'litten' },
  { id: 730, name: '西獅海壬', color: 'blue', group: 'popplio' },
  { id: 733, name: '銃嘴大鳥', color: 'black', group: 'pikipek' },
  { id: 743, name: '蝶結萌虻', color: 'yellow', group: 'cutiefly' },
  { id: 745, name: '鬃岩狼人', color: 'brown', group: 'rockruff' },
  { id: 759, name: '童偶熊', color: 'pink', group: 'stufful' },
  { id: 760, name: '穿著熊', color: 'pink', group: 'stufful' },
  { id: 761, name: '甜竹竹', color: 'purple' },
  { id: 774, name: '小隕星', color: 'brown' },
  { id: 775, name: '樹枕尾熊', color: 'blue' },
  { id: 791, name: '索爾迦雷歐', color: 'white' },
  { id: 792, name: '露奈雅拉', color: 'purple' },
  { id: 801, name: '瑪機雅娜', color: 'gray' },
  { id: 808, name: '美錄坦', color: 'gray', group: 'meltan' },
  { id: 809, name: '美錄梅塔', color: 'gray', group: 'meltan' },
  { id: 807, name: '捷拉奧拉', color: 'yellow' },
  { id: 812, name: '轟擂金剛猩', color: 'green', group: 'grookey' },
  { id: 815, name: '閃焰王牌', color: 'white', group: 'scorbunny' },
  { id: 818, name: '千面避役', color: 'blue', group: 'sobble' },
  { id: 820, name: '藏飽栗鼠', color: 'brown', group: 'skwovet' },
  { id: 821, name: '稚山雀', color: 'blue', group: 'rookidee' },
  { id: 823, name: '鋼鎧鴉', color: 'purple', group: 'rookidee' },
  { id: 829, name: '幼棉棉', color: 'green', group: 'goss' },
  { id: 830, name: '白蓬蓬', color: 'green', group: 'goss' },
  { id: 835, name: '來電汪', color: 'yellow' },
  { id: 873, name: '雪絨蛾', color: 'white', group: 'snom' },
  { id: 875, name: '冰砌鵝', color: 'blue' },
  { id: 876, name: '愛管侍', color: 'purple' },
  { id: 888, name: '蒼響', color: 'blue', group: 'wolf' },
  { id: 889, name: '藏瑪然特', color: 'red', group: 'wolf' },
  { id: 891, name: '熊徒弟', color: 'gray' },
  { id: 894, name: '雷吉艾勒奇', color: 'yellow' },
  { id: 908, name: '魔幻假面喵', color: 'green', group: 'sprig' },
  { id: 914, name: '狂歡浪舞鴨', color: 'blue', group: 'quaxly' },
  { id: 916, name: '飄香豚', color: 'gray' },
  { id: 922, name: '布土撥', color: 'yellow', group: 'mouse' },
  { id: 923, name: '巴布土撥', color: 'yellow', group: 'mouse' },
  { id: 924, name: '一對鼠', color: 'white', group: 'mouse' },
  { id: 925, name: '一家鼠', color: 'white', group: 'mouse' },
  { id: 927, name: '麻花犬', color: 'brown', group: 'fidough' },
  { id: 928, name: '迷你芙', color: 'green' },
  { id: 935, name: '炭小侍', color: 'red' },
  { id: 941, name: '大電海燕', color: 'yellow', group: 'wattrel' },
  { id: 955, name: '飄飄雛', color: 'yellow' },
  { id: 959, name: '巨鍛匠', color: 'pink', group: 'tinka' },
  { id: 963, name: '波普海豚', color: 'blue' },
  { id: 971, name: '墓仔狗', color: 'white' },
  { id: 974, name: '走鯨', color: 'white' },
  { id: 977, name: '吃吼霸', color: 'blue' },
  { id: 978, name: '米立龍', color: 'pink' },
  { id: 999, name: '索財靈', color: 'brown' },
  { id: 1007, name: '故勒頓', color: 'red', group: 'raidon' },
  { id: 1008, name: '密勒頓', color: 'blue', group: 'raidon' },
  { id: 1017, name: '厄鬼椪', color: 'green' },
  { id: 1024, name: '太樂巴戈斯', color: 'blue' },
  { id: 394, name: "波皇子", color: "blue", group: "piplup" },
  { id: 92, name: "鬼斯", color: "purple", group: "gastly" },
  { id: 93, name: "鬼斯通", color: "purple", group: "gastly" },
];
export const BY_ID = Object.fromEntries(ROSTER.map((p) => [p.id, p]));
// The order of the very first rounds (her favourites).
export const OPENING = [25, 4, 7, 1, 393, 702, 235];

const SRC = [
  (id) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`,
  (id) => `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${id}.png`,
];

const imgs = new Map(); // id -> Promise<HTMLImageElement|null>
const failed = new Set();

function loadOne(url) {
  return new Promise((res) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.decoding = 'async';
    let done = false;
    const fin = (v) => { if (!done) { done = true; clearTimeout(to); res(v); } };
    const to = setTimeout(() => fin(null), 15000);
    im.onload = () => fin(im);
    im.onerror = () => fin(null);
    im.src = url;
  });
}

export function loadImage(id) {
  if (!imgs.has(id)) {
    imgs.set(id, (async () => {
      for (const s of SRC) {
        const im = await loadOne(s(id));
        if (im && im.naturalWidth) return im;
      }
      failed.add(id);
      return null;
    })());
  }
  return imgs.get(id);
}
export const isFailed = (id) => failed.has(id);
export function resetFailed() { for (const id of failed) imgs.delete(id); failed.clear(); }

// ---------- pixelation ----------
// Returns {img: canvas (colour, with 1px ink outline), sil: canvas (solid silhouette), w, h}
const sprites = new Map(); // `${id}:${N}` -> sprite
const trims = new Map(); // id -> trimmed full-res canvas

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function trimmed(id, im) {
  if (trims.has(id)) return trims.get(id);
  const W = im.naturalWidth, H = im.naturalHeight;
  const c = canvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (d[(y * W + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1; }
  const t = canvas(x1 - x0 + 1, y1 - y0 + 1);
  t.getContext('2d').drawImage(c, x0, y0, t.width, t.height, 0, 0, t.width, t.height);
  trims.set(id, t);
  return t;
}

// High quality downscale by repeated halving, then hard alpha threshold + light posterize + ink outline.
export function pixelSprite(id, N) {
  const key = id + ':' + N;
  if (sprites.has(key)) return sprites.get(key);
  return null;
}

export async function prepare(id, sizes) {
  const im = await loadImage(id);
  if (!im) return false;
  for (const N of sizes) {
    const key = id + ':' + N;
    if (!sprites.has(key)) sprites.set(key, build(id, im, N));
  }
  return true;
}

function build(id, im, N) {
  const t = trimmed(id, im);
  const inner = N - 2; // leave room for 1px outline on each side
  const s = inner / Math.max(t.width, t.height);
  const tw = Math.max(1, Math.round(t.width * s)), th = Math.max(1, Math.round(t.height * s));
  let src = t, sw = t.width, sh = t.height;
  while (sw / 2 > tw * 1.5) {
    const nw = Math.round(sw / 2), nh = Math.round(sh / 2);
    const c = canvas(nw, nh), g = c.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, sw, sh, 0, 0, nw, nh);
    src = c; sw = nw; sh = nh;
  }
  const w = tw + 2, h = th + 2;
  const c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, sw, sh, 1, 1, tw, th);
  const id2 = g.getImageData(0, 0, w, h), d = id2.data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = d[i * 4 + 3];
    if (a > 100) {
      solid[i] = 1;
      // un-premultiply edge pixels & posterize slightly (keeps a clean pixel-art palette)
      const k = 255 / a;
      for (let ch = 0; ch < 3; ch++) {
        let v = Math.min(255, d[i * 4 + ch] * (a < 250 ? Math.min(k, 1.25) : 1));
        v = Math.round(v / 12) * 12;
        d[i * 4 + ch] = Math.min(255, v);
      }
      d[i * 4 + 3] = 255;
    } else {
      d[i * 4 + 3] = 0;
    }
  }
  // 1px outline: transparent pixels touching a solid one (4-neighbour) become dark ink
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (solid[i]) continue;
    if ((x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w])) out[i] = 1;
  }
  for (let i = 0; i < w * h; i++) if (out[i]) { d[i * 4] = 24; d[i * 4 + 1] = 22; d[i * 4 + 2] = 44; d[i * 4 + 3] = 255; }
  g.putImageData(id2, 0, 0);
  // silhouette
  const sc = canvas(w, h), sg = sc.getContext('2d');
  const sd = sg.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    if (solid[i] || out[i]) { sd.data[i * 4] = 18; sd.data[i * 4 + 1] = 18; sd.data[i * 4 + 2] = 38; sd.data[i * 4 + 3] = 255; }
  }
  sg.putImageData(sd, 0, 0);
  // white rim around the silhouette (used for glow when the right card comes close)
  const rc = canvas(w + 2, h + 2), rg = rc.getContext('2d');
  const rd = rg.createImageData(w + 2, h + 2);
  const S = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (solid[y * w + x] || out[y * w + x]);
  for (let y = 0; y < h + 2; y++) for (let x = 0; x < w + 2; x++) {
    const sx = x - 1, sy = y - 1;
    if (S(sx, sy)) continue;
    if (S(sx - 1, sy) || S(sx + 1, sy) || S(sx, sy - 1) || S(sx, sy + 1)) {
      const i = (y * (w + 2) + x) * 4; rd.data[i] = 255; rd.data[i + 1] = 250; rd.data[i + 2] = 200; rd.data[i + 3] = 255;
    }
  }
  rg.putImageData(rd, 0, 0);
  return { img: c, sil: sc, rim: rc, w, h };
}
