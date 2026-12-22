// 회원 입력 규칙. 백엔드 MemberRequest와 같아야 한다.
export const LOGIN_ID_RULE = /^[a-z0-9_]{4,30}$/;
export const LOGIN_ID_HINT = "영문 소문자, 숫자, 밑줄로 4~30자";
/** 공백 없는 영문, 숫자, 특수문자(ASCII) 8~64자 */
export const PASSWORD_RULE = /^[\x21-\x7e]{8,64}$/;
export const PASSWORD_HINT = "공백 없는 영문, 숫자, 특수문자로 8~64자";
