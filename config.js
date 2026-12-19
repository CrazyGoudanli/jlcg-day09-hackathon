// 九炼成钢 Day 09 · 平安夜黑客松 · 云端联机与口令配置
// 已绑定 Supabase 云端实时数据库，全班同学使用手机 4G/5G 或微信扫码即可实时抽卡、交卷、投票并同步到大屏！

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

  // 老师端控场口令 SHA-256 校验值（对应口令：qieman666）
  teacherPasscodeHash: 'ea61a04ad4f9efbc88479348bb8cbe7923f33a9bf78abb3f87c341f249574100'
};
