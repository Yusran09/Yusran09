#!/usr/bin/env bash
# Package release 1.4 into deliver_v14/ (the real-URL HTML is copied as built; nothing here is published or committed)
set -euo pipefail
P6=$(cd "$(dirname "$0")/.." && pwd); D=$P6/deliver_v14; S=$P6/build/shots_v14; X=$S/_xlsx; PY=$P6/../venv/bin/python
mkdir -p "$D"; rm -f "$D"/*.jpg "$D"/*.zip "$D"/*.mp4
cp "$P6/build/real/ADH_PMIS_Hub_P6.html" "$P6/build/real/ADH_PMIS_Hub_P6.html.txt" "$D/"
V=$(ls "$S"/_video/*.webm | head -1)
ffmpeg -loglevel error -y -i "$V" -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -movflags +faststart -an "$D/P6_v1.4_demo_walkthrough.mp4"
# before / after pictures of the Excel exports
for k in a_kpis b_variance_trend c_traffic_light_facility d_critical_activities f_report_manpower; do
  "$PY" -I "$P6/tools/compose_ba.py" "$S/08${k}_before.png" "$S/08${k}_after.png" "$S/09_${k}_before_after.png" > /dev/null
done
j() { ffmpeg -loglevel error -y -i "$S/$1" -vf "scale='min($3,iw)':-1:flags=lanczos" -q:v 3 "$D/$2"; }
j 01_landing_desktop_light.png                  P6_v1.4_01_landing_construction_light.jpg 1920
j 01_landing_desktop_dark.png                   P6_v1.4_02_landing_construction_dark.jpg 1920
j 01_landing_mobile_light.png                   P6_v1.4_03_landing_phone_light.jpg 716
j 02_executive_desktop_light.png                P6_v1.4_04_executive_light.jpg 1920
j 03_exec_board_matrix_desktop_light.png        P6_v1.4_05_board_and_matrix_light.jpg 1920
j 03b_exec_matrix_tooltip_desktop_light.png     P6_v1.4_06_matrix_tooltip_light.jpg 1920
j 03c_exec_board_tooltip_desktop_light.png      P6_v1.4_07_board_tooltip_light.jpg 1920
j 03_exec_board_matrix_desktop_dark.png         P6_v1.4_08_board_and_matrix_dark.jpg 1920
j 03d_exec_board_matrix_1024_light.png          P6_v1.4_09_board_and_matrix_1024_light.jpg 1536
j 03e_exec_board_mobile_light.png               P6_v1.4_10_board_phone_light.jpg 716
j 03f_exec_matrix_mobile_light.png              P6_v1.4_11_matrix_phone_light.jpg 716
j 04_exec_hero_scene_desktop_light.png          P6_v1.4_12_executive_hero_scene_light.jpg 1920
j 05c_procurement_desktop_light.png             P6_v1.4_13_procurement_scene_light.jpg 1920
j 09_b_variance_trend_before_after.png          P6_v1.4_14_excel_variance_trend_before_after.jpg 2400
j 09_c_traffic_light_facility_before_after.png  P6_v1.4_15_excel_traffic_light_before_after.jpg 2400
j 09_d_critical_activities_before_after.png     P6_v1.4_16_excel_critical_activities_before_after.jpg 2400
j 09_a_kpis_before_after.png                    P6_v1.4_17_excel_kpis_before_after.jpg 2400
j 09_f_report_manpower_before_after.png         P6_v1.4_18_excel_report_before_after.jpg 2400
(cd "$S" && zip -q -9 "$D/P6_v1.4_screenshots.zip" *.png)
# sample exports made from the test data set (the styled files only)
T=$(mktemp -d "$P6/build/xs.XXXX")
cp "$X/a_kpis_after.xlsx" "$T/ADH_Executive_KPIs.xlsx"; cp "$X/b_variance_trend_after.xlsx" "$T/ADH_variance_trend_by_contract.xlsx"
cp "$X/c_traffic_light_facility_after.xlsx" "$T/ADH_facility_traffic_light.xlsx"; cp "$X/d_critical_activities_after.xlsx" "$T/ADH_critical_activities.xlsx"
cp "$X/e_milestones_after.xlsx" "$T/ADH_milestones.xlsx"; cp "$X/f_report_manpower_after.xlsx" "$T/ADH_Manpower_Productivity_Report.xlsx"
(cd "$T" && zip -q -9 "$D/P6_v1.4_contoh_ekspor_Excel.zip" *.xlsx); rm -rf "$T"
ls -la "$D"
