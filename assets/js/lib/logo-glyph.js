/* Chữ N+X của logo Noxeras — ba đa giác sắc cạnh cùng chiều quay (nonzero → tô ra hình hợp): chữ N liền khối rồi chữ X gối lên thân phải của N.
   N: đối xứng quay 180°, mọi đầu cắt xiên SONG SONG với nét chéo, thân phải vút cao hơn và thân trái kéo thấp hơn một chút (giữ cảm giác nét phác của chủ web); X: hai lưỡi cắt chéo. Cả cụm nghiêng nhẹ.
   Không có nét nào thò ra ngoài hình hợp. Toạ độ trong khung 100×100, nằm trong ô bo góc (x,y 4→96, rx 27), tâm cụm đúng (50,50).
   Đây là NGUỒN DUY NHẤT cho phía trình duyệt; api/logo.js giữ bản sao để vẽ PNG/ICO/SVG (có test so khớp hai bản). */
export const GLYPH_POLYS = [[[21.9, 26], [40.9, 54.5], [45.1, 20], [51.4, 29.5], [46.1, 74], [27, 45.5], [22.9, 80], [16.5, 70.5]], [[53.5, 20.8], [77.7, 68.8], [76.5, 79.3], [52.2, 31.3]], [[47.7, 68.8], [83.5, 20.8], [82.2, 31.3], [46.5, 79.3]]];
export const GLYPH_D = "M21.9 26L40.9 54.5L45.1 20L51.4 29.5L46.1 74L27 45.5L22.9 80L16.5 70.5ZM53.5 20.8L77.7 68.8L76.5 79.3L52.2 31.3ZM47.7 68.8L83.5 20.8L82.2 31.3L46.5 79.3Z";
export const TILE_D = { x: 4, y: 4, w: 92, h: 92, r: 27 };
