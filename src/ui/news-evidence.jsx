import React from 'react';
import {symbolIndex} from '../game/world.mjs';

export function ArticleImpact({evidence,open,onOpenChange,summaryRef}) {
  if (!evidence) return <div id="article-analysis" className="nr-evidence nr-evidence-unavailable">
    <button type="button" className="ui-disclosure" disabled>기사 분석</button>
  </div>;

  return <details id="article-analysis" className="nr-evidence" open={open}
    onToggle={e=>{if(e.target===e.currentTarget)onOpenChange(e.currentTarget.open);}}>
    <summary className="ui-disclosure" ref={summaryRef}>기사 분석</summary>
    {open && <div className="nr-evidence-content">
      <dl className="nr-impact-steps">
        <div><dt>보도된 사건</dt><dd>{evidence.fact}<small>{evidence.source}</small></dd></div>
        <div><dt>사업에서 달라질 점</dt><dd>{evidence.relation && <span>{evidence.relation} </span>}{evidence.business}</dd></div>
        <div><dt>예상되는 재무 영향</dt><dd>{evidence.financial}</dd></div>
        <div><dt>확인할 지표</dt><dd>{evidence.metric}</dd></div>
        <div><dt>해석이 달라지는 조건</dt><dd>{evidence.conditions}</dd></div>
      </dl>
      <div className="nr-evidence-actions">
        <button type="button" className="ui-control" data-act="analyze-article" data-value={evidence.id} data-id={symbolIndex[evidence.companyCode]} data-question={evidence.question}>종목에서 확인</button>
      </div>
    </div>}
  </details>;
}
