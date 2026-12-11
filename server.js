const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());
app.use(express.static('public')); // 위 index.html을 public 폴더에 저장

// [설정 1] 우리 학원 실제 위도/경도 (구글 지도나 네이버 지도에서 학원 위치 우클릭으로 확인)
const ACADEMY_LAT = 36.3504119; 
const ACADEMY_LNG = 127.3845475;
const ALLOWED_RADIUS_METERS = 7000000; // 허용 반경 (70m 이내에서만 출석 인정)

// [설정 2] 학생 데이터베이스 예시 (실제 운영 시 MySQL, Firebase, 구글 시트 등과 연동)
const studentsDB = {
  "1234": { name: "김민준", parentPhone: "01012345678", status: "OUT" },
  "5678": { name: "이서연", parentPhone: "01087654321", status: "OUT" }
};

// 두 좌표 간 거리 계산 함수 (단위: 미터)
function getDistanceInMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const p1 = lat1 * Math.PI / 180;
  const p2 = lat2 * Math.PI / 180;
  const dp = (lat2 - lat1) * Math.PI / 180;
  const dl = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(dp/2) * Math.sin(dp/2) +
            Math.cos(p1) * Math.cos(p2) *
            Math.sin(dl/2) * Math.sin(dl/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// 카카오톡 알림톡 발송 함수 (알림톡 중계 API 연동 예시)
async function sendKakaoAlimtalk(parentPhone, studentName, type, timeStr, locationName) {
  const message = `[OO학원 안심알림]\n${studentName} 학생이 ${timeStr}에 ${locationName}에서 ${type}하였습니다.`;
  
  console.log(`[카톡 발송 시뮬레이션] 수신: ${parentPhone} / 내용: ${message}`);

  /* 실제 알림톡 중계사(예: 솔라피, 알리고 등) 연동 시 아래 주석 해제 후 API 키 입력
  await axios.post('https://api.solapi.com/messages/v4/send', {
    message: {
      to: parentPhone,
      from: '학원대표번호',
      kakaoOptions: {
        pfId: '카카오채널_발신프로필키',
        templateId: '승인받은_템플릿코드',
        variables: {
          '#{학생명}': studentName,
          '#{시간}': timeStr,
          '#{구분}': type,
          '#{장소}': locationName
        }
      }
    }
  }, { headers: { Authorization: 'Bearer YOUR_API_KEY' } });
  */
}

// 출결 처리 API 엔드포인트
app.post('/api/attendance', async (req, res) => {
  const { studentCode, lat, lng } = req.body;
  const student = studentsDB[studentCode];

  if (!student) {
    return res.status(404).json({ message: '등록되지 않은 학생 번호입니다.' });
  }

  // 1. 학원 위치 반경 검증
  const distance = getDistanceInMeters(ACADEMY_LAT, ACADEMY_LNG, lat, lng);
  if (distance > ALLOWED_RADIUS_METERS) {
    return res.status(403).json({ 
      message: `학원 현관 근처에서만 체크할 수 있습니다. (현재 학원과 약 ${Math.round(distance)}m 떨어져 있음)` 
    });
  }

  // 2. 현재 한국 시간 포맷팅
  const now = new Date();
  const timeStr = now.toLocaleTimeString('ko-KR', { 
    timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' 
  });

  // 3. 등원 / 하원 상태 자동 전환
  const nextAction = student.status === 'OUT' ? '등원' : '하원';
  student.status = student.status === 'OUT' ? 'IN' : 'OUT';

  // 4. 부모님 카카오톡 발송
  await sendKakaoAlimtalk(student.parentPhone, student.name, nextAction, timeStr, 'OO학원 본관 현관');

  return res.json({
    message: `${student.name} 학생 ${timeStr} ${nextAction} 완료!`
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`출결 서버 실행 중: 포트 ${PORT}`));