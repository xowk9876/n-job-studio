/** 2026-10-31 확인. 계산기와 가이드에서 같은 공식 근거를 연결한다. */
export type OfficialSource = { label: string; href: string }

const isa = {
  label: '국가법령정보센터 · 조세특례제한법 제91조의18 (ISA)',
  href: 'https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1024359131',
}
const pensionTax = {
  label: '국세청 · 연금계좌 세액공제',
  href: 'https://nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7875&mi=6439',
}
const depositProtection = {
  label: '금융위원회 · 예금보호한도와 보호상품 안내',
  href: 'https://www.fsc.go.kr/no040000?cnId=2817&curPage=1',
}
export const lottoResultSources: readonly OfficialSource[] = [
  { label: '동행복권 · 회차별 당첨번호와 당첨금', href: 'https://www.dhlottery.co.kr/lt645/result' },
  { label: '동행복권 · 당첨금 지급처·준비물·지급기한', href: 'https://m.dhlottery.co.kr/guide/wnrGuide' },
  { label: '국가법령정보센터 · 소득세법', href: 'https://www.law.go.kr/LSW/lsInfoP.do?ancYnChk=0&chrClsCd=010202&efYd=20260421&joNo=009702&lsiSeq=285523&urlMode=lsInfoP' },
]

export const officialSources: Record<string, readonly OfficialSource[]> = {
  '/salary': [
    { label: '국민연금공단 · 연도별 보험료율 인상 일정', href: 'https://www.nps.or.kr/pnsinfo/ntpsklg/getOHAF0016M0.do?menuId=MN24001108' },
    { label: '국민건강보험공단 · 2027년 건강보험·장기요양 요율', href: 'https://edi.nhis.or.kr/portal/images/popup/20261208_pop01longdesc.html' },
    { label: '국민건강보험공단 · 2027년 월 건강보험료 상·하한', href: 'https://www.nhis.or.kr/lm/lmxsrv/law/lawFullContent.do?SEQ=39&SEQ_HISTORY=615879' },
    { label: '국가법령정보센터 · 고용산재보험료징수법 시행령 제12조 (2027.1.1. 시행)', href: 'https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1031431095' },
    { label: '국가법령정보센터 · 고용산재보험료징수법 제13조 (근로자 부담분)', href: 'https://www.law.go.kr/LSW/lsInfoP.do?efYd=20270101&lsiSeq=284441#JO13' },
    { label: '고용노동부 · 2027년 적용 최저임금 (PDF)', href: 'https://www.law.go.kr/LSW/flDownload.do?flSeq=167847381' },
    { label: '국가법령정보센터 · 2026.2.27 개정 근로소득 간이세액표 (PDF)', href: 'https://www.law.go.kr/LSW/flDownload.do?flSeq=169798151' },
    { label: '국가법령정보센터 · 소득세법 제86조 (소액 부징수)', href: 'https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1021862055' },
    { label: '국민연금공단 · 보험료율·기준소득월액 상하한', href: 'https://www.nps.or.kr/pnsinfo/ntpsklg/getOHAF0038M0.do?menuId=MN24001113' },
    { label: '보건복지부 · 2026년 건강보험료율', href: 'https://www.mohw.go.kr/board.es?mid=a10503010100&bid=0027&act=view&list_no=1487279&tag=&nPage=1' },
    { label: '4대사회보험 정보연계센터 · 직장가입자 보험료 모의계산', href: 'https://m.4insure.or.kr/pbiz/ntcn/inscSmlCalcMobView.do' },
    { label: '국민건강보험공단 · 2026년 월 건강보험료 상·하한', href: 'https://www.nhis.or.kr/lm/lmxsrv/law/lawFullContent.do?SEQ=39&SEQ_HISTORY=595294' },
    { label: '보건복지부 · 2026년 장기요양보험료율', href: 'https://www.mohw.go.kr/board.es?mid=a10503010100&bid=0027&act=view&list_no=1487817&tag&nPage=1' },
    { label: '고용노동부 · 2026년 적용 최저임금', href: 'https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=18144&pageUnit=10' },
    pensionTax,
  ],
  '/mortgage': [
    { label: '은행연합회 · 2027년 상반기 스트레스 금리 공시', href: 'https://portal.kfb.or.kr/compare/stress_loan.php' },
    { label: '금융위원회 · 2027년 상반기 스트레스 DSR 운영 계획', href: 'https://www.korea.kr/briefing/pressReleaseView.do?newsId=156793168' },
    { label: '금융위원회 · 3단계 스트레스 DSR 시행방안', href: 'https://www.fsc.go.kr/no010101/84617' },
    { label: '금융위원회 · 2026년 하반기 스트레스 DSR 행정지도', href: 'https://better.fsc.go.kr/fsc_new/status/adminMap/OpertnDetail.do?muNo=145&postNo=4215&stNo=11' },
  ],
  '/severance': [
    { label: '고용노동부 · 퇴직금 계산기와 평균임금 산정 예시', href: 'https://moel.go.kr/retirementpayCal.do' },
    { label: '고용노동부 · 연차수당의 평균임금 포함 여부', href: 'https://1350.moel.go.kr/rtmview.do?id=1000277905' },
    { label: '고용노동부 · 퇴직금 지급기한', href: 'https://www.moel.go.kr/faq/faqView.do?seqRepeat=118' },
    { label: '국세청 · 연금소득 원천징수', href: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7888&mi=2312' },
  ],
  '/savings': [
    { label: '국가법령정보센터 · 국고금 관리법 제47조 (끝수 계산)', href: 'https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1031067671' },
    { label: '국가법령정보센터 · 지방세법 제103조의13 (특별징수)', href: 'https://law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1031176375' },
    isa, pensionTax, depositProtection,
  ],
  '/stock': [
    { label: '키움증권 · 실시간 잔고의 평가손익과 수익률', href: 'https://download.kiwoom.com/hero4_help_new/0345.htm' },
    { label: 'FINRA · 투자 성과와 수익률 계산', href: 'https://www.finra.org/investors/investing/investing-basics/evaluating-performance' },
  ],
  '/jeonse': [
    { label: '국가법령정보센터 · 주택임대차보호법', href: 'https://www.law.go.kr/LSW/lsInfoP.do?lsId=001248' },
    { label: 'HUG · 전세보증금반환보증 상품·신청 조건', href: 'https://www.khug.or.kr/hug/web/ig/dr/igdr000001.jsp?tabMenu=Y' },
    { label: '한국은행 · 기준금리 변경일과 금리', href: 'https://www.bok.or.kr/portal/singl/baseRate/list.do?menuNo=200656' },
    { label: '주택임대차보호법 시행령 제9조 · 월차임 전환 시 산정률', href: 'https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lspttninfSeq=130111' },
  ],
  '/lotto': [
    ...lottoResultSources,
    { label: '동행복권 · 복권지갑 등록과 미수령 당첨금 지급', href: 'https://m.dhlottery.co.kr/userGuide' },
    depositProtection,
  ],
}
