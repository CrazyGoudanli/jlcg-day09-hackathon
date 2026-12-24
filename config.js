// 九炼成钢 Day 09 · 平安夜黑客松 · 云端联机与口令配置
// 课堂公开连接配置。老师身份由云端校验。

window.HACKATHON_CONFIG = {
  // 课堂房间号
  roomId: 'day09-2026',

  // Supabase 云端项目参数（Publishable Key，配合数据库 RLS 权限策略安全公开使用）
  supabaseUrl: 'https://hlqlvhaoushvhwgytudp.supabase.co',
  supabaseAnonKey: 'sb_publishable_UyXE9KKbUQkqEStgO-mduQ_PlxqnjLl',

  // 学员端默认课堂口令（老师可在大屏右上角「云端联机」设置中随时在线修改）
  defaultStudentPasscode: 'qieman1224',

  // 每位同学可投心动票数（默认每人 3 票，不可投自己）
  defaultMaxVotes: 3,
};
