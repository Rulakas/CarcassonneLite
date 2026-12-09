// Reproducible, real-engine exercises. The course registry is extension-friendly.
(()=>{
 const add=(id,title,description,steps)=>CC.tutorial.register({id,title,description,steps});
 const step=(text,goal,setup={},hint='',extra={})=>({text,goal,setup,hint,...extra});
 const move=(current,x,y,r,feature=null)=>({current,place:{x,y,r},feature});
 add('placement','认识棋盘与放置地块','道路、城市、草地、修道院；旋转与边缘匹配。',[
  step('绿色代表草地，棕色代表城市，白线是道路，小屋是修道院。旋转当前地块，使所有接触的边匹配，然后放置。','place',{current:'U'},'绿色加号表示当前朝向可用；↻ 可切换到合法朝向。'),
  step('放好地块后，可以结束回合。试试不放米宝。','finish',{current:'B',phase:'claim'},'点击“不放米宝，结束回合”。')]);
 add('meeple','放置米宝','认识占领及连通限制。',[
  step('选择新地块上的修道院，放置一个米宝。','claim',{current:'B',phase:'claim'},'在地形列表中选择修道院。',{featureType:'monastery'}),
  step('在新地块的道路上放米宝。已被占领的连通地形不会出现可选标记。','claim',{current:'U',phase:'claim'},'选择道路，不要选择草地。',{featureType:'road'})]);
 add('road','道路计分','完成道路，收回米宝。',[
  step('这条道路的一端已放米宝。将道路终点接到开放端，完成道路并结束回合。','score',{moves:[move('A',1,0,1,0)],finalCurrent:'A'},'以 270° 朝向放在起始地块左侧 (-1,0)，然后结束回合。',{scoreDelta:[3,0]})]);
 add('city','城市计分','城市完工及盾牌。',[
  step('将当前城市地块接在起始城市的北侧。完成两块无盾牌城市后，在城市上放米宝并结算。','score',{current:'E'},'北侧朝向 180°；完成城市每块及每盾牌 2 分。',{featureType:'city',scoreDelta:[4,0]})]);
 add('majority','地形合并与争夺','两名玩家并列时各获全分。',[
  step('两个尚未完成的城市分别有红、蓝米宝。放下带盾牌的城市地块，将它们连接为一座完成城市，然后结束回合。','score',{moves:[move('B',0,1,0),move('B',-1,1,0),move('B',1,1,0),move('E',-1,2,1,0),move('E',1,2,3,0)],finalCurrent:'F'},'在两座小城中间 (0,2) 横向放置，不必再放米宝；双方各获 8 分。',{scoreDelta:[8,8]})]);
 add('monastery','修道院计分','补上周围最后一块地块，获得 9 分。',[
  step('修道院周围八格已有七格。把最后一格补上并结束回合，修道院即完成。','score',{moves:[move('B',0,1,0,0),move('U',-1,0,0),move('U',1,0,0),move('E',-1,1,3),move('E',1,1,1),move('B',0,2,0),move('E',-1,2,3)],finalCurrent:'E'},'在修道院右下角 (1,2) 放置，城市朝右或朝下；修道院不需要连边。',{scoreDelta:[9,0]})]);
 add('field','农田与终局','农夫与已完成城市的终局计分。',[
  step('农田上的米宝是农夫，直到终局才回收。选择农田放置米宝。','claim',{current:'B',phase:'claim'},'选择农田，米宝会横放。',{featureType:'field'}),
  step('这是教学专用的末张牌局面。完成北侧城市，再在新地块的农田放置农夫，观察终局计分。','end',{current:'E',shortDeck:[]},'将城市朝下接在起始地块北侧，并选择农田。',{featureType:'field'})]);
 add('river','河流 I','源头、弯道与湖泊。',[
  step('河流必须从唯一开放的河端延伸，连续弯曲方向不得相同。放置当前河流地块。','place',{river:true},'观察河流的蓝色边，旋转地块。'),
  step('不能把米宝放在河流上，但可选择符合条件的其他地形。结束当前回合。','finish',{river:true,phase:'claim'},'可跳过放置米宝。')]);
 add('practice','综合练习','按真实规则完成一场双人本地游戏。',[
  step('现在可以自由放置地块与米宝，两名本地玩家轮流操作，直到终局。','end',{river:false},'可随时重试；计分由真实规则引擎执行。')]);
})();
