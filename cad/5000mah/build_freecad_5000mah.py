import os
import FreeCAD as App
import Mesh
import Part

# ============================================================================
# Kaze-Katana 5000mAh Extended-Battery Enclosure — Native FreeCAD B-Rep Generator
# Matches cad/5000mah/kaze_katana_5000mah.scad (88.4 x 99.0 x 17.6 mm)
# ============================================================================

WALL        = 2.0
FLOOR       = 1.6
LID_T       = 2.0
LIP_H       = 1.4
LIP_CLEAR   = 0.25
CORNER_R    = 3.5

ESP_BAY_W   = 28.8
ESP_BAY_L   = 65.0
ESP_LEDGE_Z = 9.0
DIVIDER_W   = 1.6
RIGHT_BAY_W = 54.0   # 52.0 mm 5000mAh LiPo + 2.0 mm clearance
BAT_DIV_Y   = 28.05

INNER_W     = ESP_BAY_W + DIVIDER_W + RIGHT_BAY_W  # 84.4
INNER_L     = 95.0                                 # 28.05 front + 1.6 div + 58.0 bat + 7.35 rear boss clearance
INNER_H     = 14.0

OUTER_W     = INNER_W + 2 * WALL                   # 88.4
OUTER_L     = INNER_L + 2 * WALL                   # 99.0
BASE_H      = FLOOR + INNER_H                      # 15.6

BOSS_OFFSET = 4.6
BOSS_OD     = 5.4
BOSS_PILOT  = 2.1
BOSS_CLR    = 2.8
BOSS_CBORE  = 5.0
BOSS_CB_D   = 1.0

USBC_W      = 14.0
USBC_H      = 7.6
USBC_FLARE  = 1.2

ESP_X0      = WALL
DIV_X0      = WALL + ESP_BAY_W
RIGHT_X0    = DIV_X0 + DIVIDER_W

ESP_PCB_X0    = ESP_X0 + 0.43
ESP_PCB_Y0    = WALL + 0.2
ESP_USB1_X    = ESP_PCB_X0 + 8.01
ESP_USB2_X    = ESP_PCB_X0 + 19.93
ESP_DUAL_CX   = (ESP_USB1_X + ESP_USB2_X) / 2.0
ESP_DUAL_W    = (ESP_USB2_X - ESP_USB1_X) + 13.6
ESP_USB_Z     = FLOOR + ESP_LEDGE_Z + 1.0 + 1.6

# Exact ESP32-S3-WROOM-1.STEP tactile buttons & 4-leg WS2812B RGB LED (P302)
BTN1_X        = ESP_PCB_X0 + 19.12
BTN1_Y        = ESP_PCB_Y0 + 28.27
BTN2_X        = ESP_PCB_X0 + 19.12
BTN2_Y        = ESP_PCB_Y0 + 33.50
RGB_LED_X     = ESP_PCB_X0 + 8.83
RGB_LED_Y     = ESP_PCB_Y0 + 18.43
BTN_PLUNGER_H = 1.8

TP_X_RIGHT  = OUTER_W - WALL
TP_Y0       = WALL + 10.5
TP_Y_CENTER = TP_Y0 + 8.7
TP_LED1_X   = OUTER_W - WALL - 0.2 - 9.69
TP_LED2_X   = OUTER_W - WALL - 0.2 - 14.59
TP_LED_Y    = TP_Y0 + 0.78
TP_STANDOFF = 2.0
TP_USB_Z    = FLOOR + TP_STANDOFF + 0.94 + 1.4

SW_X_CENTER = RIGHT_X0 + 16.5
SW_HOLE_DX  = 7.50
SW_HOLE_D   = 2.4
SW_SLOT_W   = 9.0
SW_SLOT_H   = 4.8
SW_Z_CENTER = FLOOR + 7.2

BOSS_COORDS = [
    (RIGHT_X0 + 3.0,        BOSS_OFFSET + 0.4),
    (OUTER_W - BOSS_OFFSET, BOSS_OFFSET + 0.4),
    (BOSS_OFFSET,           OUTER_L - BOSS_OFFSET),
    (OUTER_W - BOSS_OFFSET, OUTER_L - BOSS_OFFSET),
]


def rounded_box(w, l, h, r, x=0.0, y=0.0, z=0.0):
    b = Part.makeBox(w, l, h, App.Vector(x, y, z))
    v_edges = [
        e for e in b.Edges
        if abs(e.Vertexes[0].Point.x - e.Vertexes[1].Point.x) < 1e-4
        and abs(e.Vertexes[0].Point.y - e.Vertexes[1].Point.y) < 1e-4
    ]
    return b.makeFillet(r, v_edges)


def box(w, l, h, x, y, z):
    return Part.makeBox(w, l, h, App.Vector(x, y, z))


def cyl(d, h, x, y, z, axis=App.Vector(0, 0, 1)):
    return Part.makeCylinder(d / 2.0, h, App.Vector(x, y, z), axis)


def pill_y(cx, cz, pw, ph, depth):
    span = pw - ph
    c1 = cyl(ph, depth + 1.0, cx - span / 2.0, -0.5, cz, App.Vector(0, 1, 0))
    c2 = cyl(ph, depth + 1.0, cx + span / 2.0, -0.5, cz, App.Vector(0, 1, 0))
    mid = box(span, depth + 1.0, ph, cx - span / 2.0, -0.5, cz - ph / 2.0)
    cut = c1.fuse(c2).fuse(mid)
    f_r1 = ph / 2.0 + USBC_FLARE
    f_r2 = ph / 2.0
    fc1 = Part.makeCone(f_r1, f_r2, USBC_FLARE, App.Vector(cx - span / 2.0, 0.0, cz), App.Vector(0, 1, 0))
    fc2 = Part.makeCone(f_r1, f_r2, USBC_FLARE, App.Vector(cx + span / 2.0, 0.0, cz), App.Vector(0, 1, 0))
    w_outer = Part.makePolygon([
        App.Vector(cx - span/2.0, -0.2, cz - f_r1 - 0.2),
        App.Vector(cx + span/2.0, -0.2, cz - f_r1 - 0.2),
        App.Vector(cx + span/2.0, -0.2, cz + f_r1 + 0.2),
        App.Vector(cx - span/2.0, -0.2, cz + f_r1 + 0.2),
        App.Vector(cx - span/2.0, -0.2, cz - f_r1 - 0.2),
    ])
    w_inner = Part.makePolygon([
        App.Vector(cx - span/2.0, USBC_FLARE, cz - f_r2),
        App.Vector(cx + span/2.0, USBC_FLARE, cz - f_r2),
        App.Vector(cx + span/2.0, USBC_FLARE, cz + f_r2),
        App.Vector(cx - span/2.0, USBC_FLARE, cz + f_r2),
        App.Vector(cx - span/2.0, USBC_FLARE, cz - f_r2),
    ])
    fmid = Part.makeLoft([w_outer, w_inner], True, True)
    return cut.fuse(fc1).fuse(fc2).fuse(fmid)


def pill_x(cy, cz, pw, ph, depth):
    span = pw - ph
    x0 = OUTER_W - depth - 0.5
    c1 = cyl(ph, depth + 1.0, x0, cy - span / 2.0, cz, App.Vector(1, 0, 0))
    c2 = cyl(ph, depth + 1.0, x0, cy + span / 2.0, cz, App.Vector(1, 0, 0))
    mid = box(depth + 1.0, span, ph, x0, cy - span / 2.0, cz - ph / 2.0)
    cut = c1.fuse(c2).fuse(mid)
    f_r1 = ph / 2.0
    f_r2 = ph / 2.0 + USBC_FLARE
    xf = OUTER_W - USBC_FLARE
    fc1 = Part.makeCone(f_r1, f_r2, USBC_FLARE, App.Vector(xf, cy - span / 2.0, cz), App.Vector(1, 0, 0))
    fc2 = Part.makeCone(f_r1, f_r2, USBC_FLARE, App.Vector(xf, cy + span / 2.0, cz), App.Vector(1, 0, 0))
    w_inner = Part.makePolygon([
        App.Vector(xf, cy - span/2.0, cz - f_r1),
        App.Vector(xf, cy + span/2.0, cz - f_r1),
        App.Vector(xf, cy + span/2.0, cz + f_r1),
        App.Vector(xf, cy - span/2.0, cz + f_r1),
        App.Vector(xf, cy - span/2.0, cz - f_r1),
    ])
    w_outer = Part.makePolygon([
        App.Vector(OUTER_W + 0.2, cy - span/2.0, cz - f_r2 - 0.2),
        App.Vector(OUTER_W + 0.2, cy + span/2.0, cz - f_r2 - 0.2),
        App.Vector(OUTER_W + 0.2, cy + span/2.0, cz + f_r2 + 0.2),
        App.Vector(OUTER_W + 0.2, cy - span/2.0, cz + f_r2 + 0.2),
        App.Vector(OUTER_W + 0.2, cy - span/2.0, cz - f_r2 - 0.2),
    ])
    fmid = Part.makeLoft([w_inner, w_outer], True, True)
    return cut.fuse(fc1).fuse(fc2).fuse(fmid)


def build_base():
    outer = rounded_box(OUTER_W, OUTER_L, BASE_H, CORNER_R)
    cavity = rounded_box(INNER_W, INNER_L, INNER_H + 1.0, max(1.0, CORNER_R - WALL), WALL, WALL, FLOOR)
    base = outer.cut(cavity)

    # Internal divider wall between ESP32 bay (left) and Battery/TP4056 bay (right)
    div = box(DIVIDER_W, INNER_L + 0.2, INNER_H - LIP_H - 0.3, DIV_X0, WALL - 0.1, FLOOR - 0.1)
    base = base.fuse(div)

    # Unified TP4056 rear stop + 5000mAh Battery front retention wall (wire slot above TP4056 PCB)
    bat_div = box(RIGHT_BAY_W + 0.2, 1.6, 10.6, RIGHT_X0 - 0.1, WALL + BAT_DIV_Y, FLOOR - 0.1)
    bat_div = bat_div.cut(box(8.0, 2.6, 6.2, RIGHT_X0 + 2.0, WALL + BAT_DIV_Y - 0.5, FLOOR + 4.8))
    base = base.fuse(bat_div)

    # ESP32-S3 stepped ledges & stops + TP4056 3-axis snug cradle (anchored to right wall)
    for part in [
        box(1.7, 52.0, ESP_LEDGE_Z + 0.1, ESP_X0 - 0.1, WALL + 6.0, FLOOR - 0.1),
        box(1.7, 52.0, ESP_LEDGE_Z + 0.1, DIV_X0 - 1.6, WALL + 6.0, FLOOR - 0.1),
        box(3.3, 4.1, ESP_LEDGE_Z + 0.1, ESP_X0 - 0.1, WALL - 0.1, FLOOR - 0.1),
        box(3.3, 4.1, ESP_LEDGE_Z + 0.1, DIV_X0 - 3.2, WALL - 0.1, FLOOR - 0.1),
        box(16.0, 2.0, ESP_LEDGE_Z + 2.6, ESP_X0 + 6.0, WALL + ESP_BAY_L, FLOOR - 0.1),
        # TP4056 3-axis snug cradle (anchored to TP_X_RIGHT = OUTER_W - WALL)
        box(28.0, 2.2, TP_STANDOFF + 0.1, TP_X_RIGHT - 29.6, TP_Y0, FLOOR - 0.1),
        box(28.0, 2.4, TP_STANDOFF + 0.1, TP_X_RIGHT - 29.6, TP_Y0 + 15.2, FLOOR - 0.1),
        box(27.5, 1.5, TP_STANDOFF + 1.9, TP_X_RIGHT - 29.6, TP_Y0 - 1.65, FLOOR - 0.1),
        box(1.95, 8.4, TP_STANDOFF + 2.3, TP_X_RIGHT - 31.6, TP_Y0 + 4.5, FLOOR - 0.1),
    ]:
        base = base.fuse(part)

    # 4x M2.5 screw bosses
    for bx, by in BOSS_COORDS:
        base = base.fuse(cyl(BOSS_OD, INNER_H - 0.1, bx, by, FLOOR - 0.1))

    # Cutouts (wide flared dual ESP32 USB-C + flared TP4056 USB-C + SPDT slot & 2x M2 screw holes)
    base = base.cut(pill_y(ESP_DUAL_CX, ESP_USB_Z, ESP_DUAL_W, USBC_H, WALL + 1.0))
    base = base.cut(box(SW_SLOT_W, WALL + 1.5, SW_SLOT_H, SW_X_CENTER - SW_SLOT_W / 2.0, -0.5, SW_Z_CENTER - SW_SLOT_H / 2.0))
    for dx in (-SW_HOLE_DX, SW_HOLE_DX):
        base = base.cut(cyl(SW_HOLE_D, WALL + 1.5, SW_X_CENTER + dx, -0.5, SW_Z_CENTER, App.Vector(0, 1, 0)))
        base = base.cut(cyl(4.2, 0.85, SW_X_CENTER + dx, -0.05, SW_Z_CENTER, App.Vector(0, 1, 0)))
    base = base.cut(pill_x(TP_Y_CENTER, TP_USB_Z, USBC_W, USBC_H, WALL + 1.5))

    # Pilot holes
    for bx, by in BOSS_COORDS:
        base = base.cut(cyl(BOSS_PILOT, INNER_H + 1.0, bx, by, FLOOR + 2.5))

    # Unobstructed wire pass-through cutting BOTH divider wall AND ESP32 right ledge
    base = base.cut(box(DIVIDER_W + 3.6, 12.0, 8.0, DIV_X0 - 2.6, WALL + 12.0, FLOOR + 0.2))

    # Wi-Fi antenna rear wall relief
    base = base.cut(box(20.0, WALL - 0.9, 7.5, ESP_X0 + 4.0, OUTER_L - WALL - 0.1, FLOOR + 6.0))
    return base.removeSplitter()


def build_lid():
    lid = rounded_box(OUTER_W, OUTER_L, LID_T, CORNER_R, 0, 0, BASE_H)

    # Internal alignment lip
    lip_out = rounded_box(
        INNER_W - 2 * LIP_CLEAR,
        INNER_L - 2 * LIP_CLEAR,
        LIP_H + 0.1,
        max(0.8, CORNER_R - WALL),
        WALL + LIP_CLEAR,
        WALL + LIP_CLEAR,
        BASE_H - LIP_H,
    )
    lip_in = rounded_box(
        INNER_W - 2 * (LIP_CLEAR + 1.4),
        INNER_L - 2 * (LIP_CLEAR + 1.4),
        LIP_H + 1.0,
        max(0.5, CORNER_R - WALL - 1.2),
        WALL + LIP_CLEAR + 1.4,
        WALL + LIP_CLEAR + 1.4,
        BASE_H - LIP_H - 0.5,
    )
    lip = lip_out.cut(lip_in)
    for bx, by in BOSS_COORDS:
        lip = lip.cut(cyl(BOSS_OD + 1.0, LIP_H + 1.0, bx, by, BASE_H - LIP_H - 0.5))
    # Notch lip above wide dual ESP32 USB-C window
    lip = lip.cut(box(ESP_DUAL_W + 1.0, 3.0, LIP_H + 1.0, ESP_DUAL_CX - ESP_DUAL_W / 2.0 - 0.5, WALL - 0.5, BASE_H - LIP_H - 0.5))

    lid = lid.fuse(lip)

    # Centered 5000mAh battery hold-down pad on underside
    lid = lid.fuse(box(26.0, 30.0, 1.8, RIGHT_X0 + 14.0, WALL + BAT_DIV_Y + 15.0, BASE_H - 1.8))

    # TP4056 top clamp pillars (pad-free: #1 over metal USB-C shell, #2 on bare rear PCB edge)
    tp_usb_clamp_z = FLOOR + TP_STANDOFF + 3.82
    lid = lid.fuse(box(3.0, 4.0, BASE_H - tp_usb_clamp_z + 0.1, TP_X_RIGHT - 4.9, TP_Y_CENTER - 2.0, tp_usb_clamp_z))
    tp_pcb_clamp_z = FLOOR + TP_STANDOFF + 1.15
    lid = lid.fuse(box(3.0, 1.6, BASE_H - tp_pcb_clamp_z + 0.1, TP_X_RIGHT - 19.9, TP_Y0 + 15.6, tp_pcb_clamp_z))

    # Underside plunger pads for BOOT & RST flexure push-buttons (Ø 4.0 mm)
    lid = lid.fuse(cyl(4.0, BTN_PLUNGER_H + 0.1, BTN1_X, BTN1_Y, BASE_H - BTN_PLUNGER_H))
    lid = lid.fuse(cyl(4.0, BTN_PLUNGER_H + 0.1, BTN2_X, BTN2_Y, BASE_H - BTN_PLUNGER_H))

    # Screw clearance + M2.5 Allen SHCS flat counterbore holes
    for bx, by in BOSS_COORDS:
        lid = lid.cut(cyl(BOSS_CLR, LID_T + LIP_H + 2.0, bx, by, BASE_H - LIP_H - 1.0))
        lid = lid.cut(cyl(BOSS_CBORE, BOSS_CB_D + 0.2, bx, by, BASE_H + LID_T - BOSS_CB_D))

    # Upper half + 45° outer chamfer of ESP32 dual USB-C window (prevents lid from blocking thick cables)
    lid = lid.cut(pill_y(ESP_DUAL_CX, ESP_USB_Z, ESP_DUAL_W, USBC_H, WALL + 1.2))

    # Soft compliant U-shaped cantilever flexure buttons
    for by in (BTN1_Y, BTN2_Y):
        lid = lid.cut(box(13.2, 0.8, LID_T + 1.0, BTN1_X - 10.5, by - 2.4, BASE_H - 0.5))
        lid = lid.cut(box(13.2, 0.8, LID_T + 1.0, BTN1_X - 10.5, by + 1.6, BASE_H - 0.5))
        lid = lid.cut(box(0.8, 4.8, LID_T + 1.0, BTN1_X + 1.9, by - 2.4, BASE_H - 0.5))
        lid = lid.cut(box(9.0, 3.4, 1.1, BTN1_X - 11.2, by - 1.7, BASE_H - 0.1))

    # TP4056 LED1 & LED2 sight holes (Ø 2.2 mm + 45° top chamfer)
    for lx in (TP_LED1_X, TP_LED2_X):
        lid = lid.cut(cyl(2.2, LID_T + 2.0, lx, TP_LED_Y, BASE_H - 1.0))
        lid = lid.cut(Part.makeCone(1.1, 1.7, 0.7, App.Vector(lx, TP_LED_Y, BASE_H + LID_T - 0.6)))

    # Exact ESP32-S3 4-leg WS2812B RGB LED cutout (Ø 3.8 mm + 45° top chamfer)
    lid = lid.cut(cyl(3.8, LID_T + 2.0, RGB_LED_X, RGB_LED_Y, BASE_H - 1.0))
    lid = lid.cut(Part.makeCone(1.9, 2.7, 0.9, App.Vector(RGB_LED_X, RGB_LED_Y, BASE_H + LID_T - 0.8)))

    # Engraved "KAZE-KATANA" text (0.4 mm deep) on top shell
    font_dir = "/usr/share/fonts/truetype/liberation/"
    font_file = "LiberationSans-Bold.ttf"
    if os.path.exists(os.path.join(font_dir, font_file)):
        chars = Part.makeWireString("KAZE-KATANA", font_dir, font_file, 6.2, 0.4)
        solids = []
        for wires in chars:
            if not wires:
                continue
            wires_sorted = sorted(wires, key=lambda w: w.BoundBox.XLength * w.BoundBox.YLength, reverse=True)
            face = Part.Face(wires_sorted)
            solids.append(face.extrude(App.Vector(0, 0, 0.6)))
        if solids:
            text_comp = Part.makeCompound(solids)
            tbb = text_comp.BoundBox
            cx = (tbb.XMin + tbb.XMax) / 2.0
            cy = (tbb.YMin + tbb.YMax) / 2.0
            text_comp.translate(App.Vector(OUTER_W / 2.0 - cx, OUTER_L * 0.68 - cy, BASE_H + LID_T - 0.4))
            lid = lid.cut(text_comp)

    return lid.removeSplitter()


def main():
    doc = App.newDocument("KazeKatana5000mAhEnclosure")

    base_shape = build_base()
    lid_shape = build_lid()

    base_obj = doc.addObject("Part::Feature", "Base_Shell")
    base_obj.Shape = base_shape

    lid_obj = doc.addObject("Part::Feature", "Top_Lid")
    lid_obj.Shape = lid_shape

    # Reference components group (5000mAh 10x52x58mm battery + imported STEP/STL boards)
    grp = doc.addObject("App::DocumentObjectGroup", "Reference_Components")

    bat_shape = box(52.0, 58.0, 10.0, RIGHT_X0 + 1.0, WALL + BAT_DIV_Y + 2.0, FLOOR + 0.2)
    bat_obj = doc.addObject("Part::Feature", "Battery_5000mAh")
    bat_obj.Shape = bat_shape
    grp.addObject(bat_obj)
    bbb = bat_shape.BoundBox
    rear_boss_y_min = (OUTER_L - BOSS_OFFSET) - BOSS_OD / 2.0
    print(f"CHECK Battery BBox: X=[{bbb.XMin:.2f},{bbb.XMax:.2f}] Y=[{bbb.YMin:.2f},{bbb.YMax:.2f}] Z=[{bbb.ZMin:.2f},{bbb.ZMax:.2f}]")
    print(f"CHECK Battery Clearances: left_div={bbb.XMin - (DIV_X0 + DIVIDER_W):.2f}mm  right_wall={(OUTER_W - WALL) - bbb.XMax:.2f}mm  front_div={bbb.YMin - (WALL + BAT_DIV_Y + 1.6):.2f}mm  rear_boss={rear_boss_y_min - bbb.YMax:.2f}mm")

    if os.path.exists("ESP32-S3-WROOM-1.STEP"):
        esp_s = Part.read("ESP32-S3-WROOM-1.STEP")
        esp_s.translate(App.Vector(ESP_PCB_X0 - (-4.97), WALL + 0.2 - (-37.89), FLOOR + ESP_LEDGE_Z - (-1.01)))
        esp_obj = doc.addObject("Part::Feature", "ESP32_S3_DevKitC")
        esp_obj.Shape = esp_s
        grp.addObject(esp_obj)

    if os.path.exists("tp4056.stp"):
        tp_s = Part.read("tp4056.stp")
        tp_s.rotate(App.Vector(0, 0, 0), App.Vector(1, 0, 0), 90)
        bb = tp_s.BoundBox
        tp_s.translate(App.Vector(OUTER_W - WALL - 0.2 - bb.XMax, TP_Y0 - bb.YMin, FLOOR + TP_STANDOFF - bb.ZMin))
        tp_obj = doc.addObject("Part::Feature", "TP4056_Charger")
        tp_obj.Shape = tp_s
        grp.addObject(tp_obj)
        tbb = tp_s.BoundBox
        print(f"CHECK TP4056 BBox: X=[{tbb.XMin:.2f},{tbb.XMax:.2f}] Y=[{tbb.YMin:.2f},{tbb.YMax:.2f}] Z=[{tbb.ZMin:.2f},{tbb.ZMax:.2f}]")

    if os.path.exists("SPDT ON-ON Micro Slide Switch v7.stl"):
        sw_mesh = Mesh.Mesh("SPDT ON-ON Micro Slide Switch v7.stl")
        pl = App.Placement(
            App.Vector(SW_X_CENTER, WALL + 0.4, SW_Z_CENTER),
            App.Rotation(App.Vector(1, 0, 0), 90),
        )
        sw_mesh.Placement = pl
        sw_obj = doc.addObject("Mesh::Feature", "SPDT_Slide_Switch")
        sw_obj.Mesh = sw_mesh
        grp.addObject(sw_obj)
        sbb = sw_mesh.BoundBox
        print(f"CHECK SPDT BBox: X=[{sbb.XMin:.2f},{sbb.XMax:.2f}] Y=[{sbb.YMin:.2f},{sbb.YMax:.2f}] Z=[{sbb.ZMin:.2f},{sbb.ZMax:.2f}]")
        print(f"CHECK SPDT Clearances: left_boss={sbb.XMin - (RIGHT_X0 + 3.0 + BOSS_OD/2):.2f}mm  right_boss={(OUTER_W - BOSS_OFFSET - BOSS_OD/2) - sbb.XMax:.2f}mm  tp_lip={(TP_Y0 - 1.65) - sbb.YMax:.2f}mm")

    doc.recompute()

    out_dir = "cad/5000mah"
    os.makedirs(out_dir, exist_ok=True)
    doc.saveAs(f"{out_dir}/kaze_katana_5000mah_enclosure.FCStd")
    base_shape.exportStep(f"{out_dir}/kaze_katana_5000mah_base.step")
    lid_shape.exportStep(f"{out_dir}/kaze_katana_5000mah_lid.step")

    print(f"OK Base solid={base_shape.isValid()} vol={base_shape.Volume:.1f} mm3")
    print(f"OK Lid  solid={lid_shape.isValid()} vol={lid_shape.Volume:.1f} mm3")
    print(f"Saved {out_dir}/kaze_katana_5000mah_enclosure.FCStd, kaze_katana_5000mah_base.step, kaze_katana_5000mah_lid.step")


main()
