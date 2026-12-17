// Display helpers keep the two levels of detail independent of scansion.
function metreGuide(result,example){
    const {m,scans,cost,warning}=result;
    if(!m) return '';
    if(cost||warning) return 'Compare your verse with '+m.name+'. Each pāda in this metre has '+m.size+' syllables.';
    if(scans.length===4) return m.description;
    const part=scans.length===1?(example?'This example shows':'Your text matches')+' one pāda':
        scans.length===2?'Your text matches half a verse':'Your text matches '+scans.length+' pādas';
    return part+' of '+m.name+'. A complete verse has four pādas of '+m.size+' syllables each.';
}

function scanLegend(results,detailed){
    const symbols=new Set();
    for(const result of results) for(const scan of result.scans||[]){
        for(const s of scan.row) symbols.add(s.weight);
        for(const c of scan.cells||[]){
            if(c.kind!=='fit') symbols.add(c.kind==='missing'?'?':'⚠');
            if(detailed && scan.cost) symbols.add(c.pos===undefined?'·':scan.pattern[c.pos]);
            if(detailed && c.pause) symbols.add('│');
            if(c.adjusted) symbols.add('*');
        }
    }
    return symbols;
}

function rhythmGroups(row){
    const groups=[];
    for(let start=0;start<row.length;start+=3){
        const weights=row.slice(start,start+3).map(s=>s.weight).join('');
        groups.push({start,weights,name:Object.keys(ganas).find(g=>ganas[g]===weights)});
    }
    return groups;
}
