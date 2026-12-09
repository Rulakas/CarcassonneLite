// Shared multiplayer and terminal objectives. A shared win counts as 1/k.
(() => {
  function terminalUtility(values,actor){
    const score=values[actor],highest=Math.max(...values);
    const tied=values.filter(value=>value===highest).length;
    const margin=score-Math.max(...values.filter((_,index)=>index!==actor));
    return (score===highest?1/tied:0)+.001*Math.tanh(margin/50)+.000001*Math.tanh(score/50);
  }
  function utility(values,actor,remaining,aggression=1){
    if(remaining===0)return terminalUtility(values,actor);
    const others=values.filter((_,index)=>index!==actor),highest=Math.max(...others);
    const temperature=3+1.4*Math.sqrt(Math.max(0,remaining));
    // Smooth maximum: symmetric, monotonic and continuous across lead changes.
    const threat=highest+temperature*Math.log(others.reduce((sum,value)=>sum+Math.exp((value-highest)/temperature),0)/others.length);
    return values[actor]-aggression*threat;
  }
  CC.aiUtility={utility,terminalUtility};

})();
