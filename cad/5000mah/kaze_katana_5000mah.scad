// ============================================================================
// Kaze-Katana 5000mAh Extended-Battery Enclosure (Parametric OpenSCAD)
// ============================================================================
// Components (measured directly from provided STEP/STL files):
//   1. ESP32-S3-DevKitC : 27.94 x 63.39 x 12.94 mm (PCB 57.15 + 6.24 antenna,
//                         header pins 8.60 mm below PCB, dual USB-C on front)
//   2. 5000mAh LiPo     : 52.0 x 58.0 x 10.0 mm (+1.0 mm swelling margin)
//   3. TP4056 Charger   : 28.30 x 17.40 x 3.62 mm (USB-C on front edge)
//   4. SPDT Slide Switch: 19.50 x 4.30 x 13.60 mm (mounted on right edge)
//
// Outer Envelope: 88.4 (W) x 99.0 (L) x 17.6 (H) mm — ultra-slim side-by-side!
// 100% support-free FDM print (0.4 mm nozzle, 0.2 mm layer height).
// ============================================================================

$fn = 48;

// Select part to render: "base", "lid", "assembly", "exploded"
PART = "assembly";

// --- Enclosure Global Parameters ---
WALL        = 2.0;    // Perimeter wall thickness (5 x 0.4 mm perimeters)
FLOOR       = 1.6;    // Base floor thickness
LID_T       = 2.0;    // Lid top thickness (gives 1.0 mm solid seat under M2.5 SHCS counterbore)
LIP_H       = 1.4;    // Lid alignment lip depth
LIP_CLEAR   = 0.25;   // FDM slip fit clearance per side
CORNER_R    = 3.5;    // Sleek outer corner fillet

// --- Internal Layout Dimensions ---
// Left bay: ESP32-S3-DevKitC
ESP_BAY_W   = 28.8;   // 27.94 + 0.86 clearance
ESP_BAY_L   = 65.0;   // 63.39 + 1.61 clearance
ESP_LEDGE_Z = 9.0;    // Clears 8.60 mm bottom header pins (+0.40 mm margin)

DIVIDER_W   = 1.6;    // Internal wall between ESP32 and Battery/Charger bay

// Right bay: 103048 Battery (rear) + TP4056 & SPDT Switch (front)
RIGHT_BAY_W = 54.0;   // 52.0 mm 5000mAh battery + 2.0 mm clearance
BAT_W       = 53.2;   // 52.0 + 1.2 clearance
BAT_L       = 60.0;   // 58.0 + 2.0 lead/wire clearance
BAT_DIV_Y   = 28.05;  // Unified wall: front face (WALL+28.05=30.05) retains TP4056, rear face retains 103048 battery

// Inner & Outer Envelope
INNER_W     = ESP_BAY_W + DIVIDER_W + RIGHT_BAY_W; // 64.4 mm
INNER_L     = 95.0;                                // 28.05 front + 1.6 div + 58.0 bat + 7.35 rear boss clearance
INNER_H     = 14.0;                                // Clears 13.33 mm ESP32 + 0.67 mm margin

OUTER_W     = INNER_W + 2 * WALL;                  // 68.4 mm
OUTER_L     = INNER_L + 2 * WALL;                  // 87.0 mm
BASE_H      = FLOOR + INNER_H;                     // 15.6 mm
TOTAL_H     = BASE_H + LID_T;                      // 17.2 mm

// Corner M2.5 Allen socket head cap screw (DIN 912) bosses
BOSS_OFFSET = 4.6;
BOSS_OD     = 5.4;
BOSS_PILOT  = 2.1;    // M2.5 self-tapping pilot hole
BOSS_CLR    = 2.8;    // Lid clearance hole
BOSS_CBORE  = 5.0;    // M2.5 SHCS flat counterbore diameter (head Ø 4.5 mm + 0.5 mm)
BOSS_CB_D   = 1.0;    // Flat counterbore depth (leaves 1.0 mm solid bearing seat)

// USB-C cutout dimensions (generous for thick/braided USB-C overmolds + 45° outer flare)
USBC_W       = 14.0;
USBC_H       = 7.6;
USBC_FLARE   = 1.2;   // 45-degree outer chamfer depth

// Derived X coordinates (from outer left X=0)
ESP_X0      = WALL;
DIV_X0      = WALL + ESP_BAY_W;
RIGHT_X0    = DIV_X0 + DIVIDER_W;

// Exact USB-C X centers from ESP32-S3-WROOM-1.STEP measurements:
// Port 1 (USB-OTG): 8.01 mm from PCB left edge
// Port 2 (UART)   : 19.93 mm from PCB left edge
ESP_PCB_X0  = ESP_X0 + 0.43; // Centered in 28.8 mm bay
ESP_PCB_Y0  = WALL + 0.2;    // Front PCB edge matches STEP alignment
ESP_USB1_X  = ESP_PCB_X0 + 8.01;
ESP_USB2_X  = ESP_PCB_X0 + 19.93;
ESP_DUAL_CX = (ESP_USB1_X + ESP_USB2_X) / 2;
ESP_DUAL_W  = (ESP_USB2_X - ESP_USB1_X) + 13.6; // ~25.5 mm wide dual-port opening
ESP_USB_Z   = FLOOR + ESP_LEDGE_Z + 1.0 + 1.6; // PCB bottom + 1.0 PCB + 1.6 port center = 13.2 mm

// Exact ESP32-S3-WROOM-1.STEP tactile buttons & 4-leg WS2812B RGB LED (P302, '+' at top-left)
BTN1_X      = ESP_PCB_X0 + 19.12; // BOOT/RST tactile switch 1
BTN1_Y      = ESP_PCB_Y0 + 28.27;
BTN2_X      = ESP_PCB_X0 + 19.12; // RST/BOOT tactile switch 2
BTN2_Y      = ESP_PCB_Y0 + 33.50;
RGB_LED_X   = ESP_PCB_X0 + 8.83;  // Exact 4-leg WS2812B RGB LED center
RGB_LED_Y   = ESP_PCB_Y0 + 18.43;
BTN_PLUNGER_H = 1.8;              // Reaches 0.2 mm above switch plunger (2.0 mm above PCB)

// TP4056 sits in front-right zone (X: RIGHT_X0 + 1.5 .. +19.5, Y: WALL .. WALL + 22.0)
// Rotated so 17.4 mm width is along X and USB-C port faces front wall (Y=0)
TP_W        = 17.8;
TP_L        = 29.5;   // Note: TP4056 is 28.3 mm long; fits cleanly with Y=2..31.5!
// Let's keep TP4056 rotated with 28.3 mm along X (parallel to front) OR along Y:
// Along Y (Y: 2..30.5) leaves Y: 32.1..78.0 = 45.9 mm -> too short for 48 mm battery!
// Along X (width 17.8 along Y, length 28.3 along X) leaves Y: 22..78 = 56 mm -> PERFECT for 48 mm battery!
// Then TP4056 USB-C port faces the RIGHT wall (X=OUTER_W) at Y = WALL + 9.0,
// and SPDT Slide Switch mounts on the FRONT wall (Y=0) at X = RIGHT_X0 + 15.0!

TP_X_RIGHT  = OUTER_W - WALL;
TP_Y0       = WALL + 10.5;     // Clears 8.1 mm SPDT body+pins (ends at Y=10.1) + 1.65 mm front lip
TP_Y_CENTER = TP_Y0 + 8.7;     // Center of 17.4 mm TP4056 width
TP_LED1_X   = OUTER_W - WALL - 0.2 - 9.69;  // 56.51 mm (T38/T39)
TP_LED2_X   = OUTER_W - WALL - 0.2 - 14.59; // 51.61 mm (T40/T41)
TP_LED_Y    = TP_Y0 + 0.78;                 // 13.28 mm
TP_STANDOFF = 2.0;
TP_USB_Z    = FLOOR + TP_STANDOFF + 0.94 + 1.4; // ~5.94 mm from bottom

// SPDT Micro Slide Switch on FRONT wall (Y=0), right side (X = RIGHT_X0 + 16.5)
// Switch flange: 19.5 mm wide (X) x 4.3 mm tall (Z), ear holes at ±7.50 mm (15.0 mm C-C)
SW_X_CENTER = RIGHT_X0 + 16.5;
SW_HOLE_DX  = 7.50;
SW_HOLE_D   = 2.4;             // M2 clearance hole
SW_SLOT_W   = 9.0;
SW_SLOT_H   = 4.8;
SW_Z_CENTER = FLOOR + 7.2;

// ============================================================================
// Helper Modules
// ============================================================================

module rounded_box(w, l, h, r) {
    linear_extrude(height = h)
        offset(r = r)
            offset(delta = -r)
                square([w, l]);
}

module pill_cutout_y(cx, cz, pw, ph, depth) {
    // Horizontal pill cutout through Y=0 wall with 45-degree outer chamfer flare
    translate([cx, -0.5, cz])
        rotate([-90, 0, 0])
            hull() {
                translate([-(pw - ph)/2, 0, 0]) cylinder(d = ph, h = depth + 1);
                translate([ (pw - ph)/2, 0, 0]) cylinder(d = ph, h = depth + 1);
            }
    // Outer 45° flare on front face (Y = 0 .. USBC_FLARE)
    hull() {
        translate([cx, -0.2, cz])
            rotate([-90, 0, 0])
                hull() {
                    translate([-(pw - ph)/2, 0, 0]) cylinder(d = ph + 2*USBC_FLARE, h = 0.25);
                    translate([ (pw - ph)/2, 0, 0]) cylinder(d = ph + 2*USBC_FLARE, h = 0.25);
                }
        translate([cx, USBC_FLARE, cz])
            rotate([-90, 0, 0])
                hull() {
                    translate([-(pw - ph)/2, 0, 0]) cylinder(d = ph, h = 0.1);
                    translate([ (pw - ph)/2, 0, 0]) cylinder(d = ph, h = 0.1);
                }
    }
}

module pill_cutout_x(cy, cz, pw, ph, depth) {
    // Horizontal pill cutout through X=OUTER_W wall with 45-degree outer chamfer flare
    translate([OUTER_W - depth - 0.5, cy, cz])
        rotate([0, 90, 0])
            hull() {
                translate([0, -(pw - ph)/2, 0]) cylinder(d = ph, h = depth + 1);
                translate([0,  (pw - ph)/2, 0]) cylinder(d = ph, h = depth + 1);
            }
    // Outer 45° flare on right face (X = OUTER_W - USBC_FLARE .. OUTER_W)
    hull() {
        translate([OUTER_W - 0.05, cy, cz])
            rotate([0, 90, 0])
                hull() {
                    translate([0, -(pw - ph)/2, 0]) cylinder(d = ph + 2*USBC_FLARE, h = 0.25);
                    translate([0,  (pw - ph)/2, 0]) cylinder(d = ph + 2*USBC_FLARE, h = 0.25);
                }
        translate([OUTER_W - USBC_FLARE, cy, cz])
            rotate([0, 90, 0])
                hull() {
                    translate([0, -(pw - ph)/2, 0]) cylinder(d = ph, h = 0.1);
                    translate([0,  (pw - ph)/2, 0]) cylinder(d = ph, h = 0.1);
                }
    }
}

module corner_positions() {
    // 4 collision-free M2.5 screw bosses:
    //   1. Front-mid (inside front-left of right bay, clear of ESP32 & SPDT switch)
    //   2. Front-right corner
    //   3. Rear-left corner (behind ESP32-S3)
    //   4. Rear-right corner (behind 103048 battery)
    coords = [
        [RIGHT_X0 + 3.0,        BOSS_OFFSET + 0.4],
        [OUTER_W - BOSS_OFFSET, BOSS_OFFSET + 0.4],
        [BOSS_OFFSET,           OUTER_L - BOSS_OFFSET],
        [OUTER_W - BOSS_OFFSET, OUTER_L - BOSS_OFFSET],
    ];
    for (p = coords) translate([p[0], p[1], 0]) children();
}

// ============================================================================
// Base Shell
// ============================================================================

module enclosure_base() {
    difference() {
        union() {
            // Outer slim rounded shell
            difference() {
                rounded_box(OUTER_W, OUTER_L, BASE_H, CORNER_R);
                translate([WALL, WALL, FLOOR])
                    rounded_box(INNER_W, INNER_L, INNER_H + 1, max(1.0, CORNER_R - WALL));
            }

            // Internal divider wall between ESP32 bay (left) and Battery/TP4056 bay (right)
            translate([DIV_X0, WALL - 0.1, FLOOR - 0.1])
                cube([DIVIDER_W, INNER_L + 0.2, INNER_H - LIP_H - 0.3]);

            // Unified TP4056 rear stop + 103048 Battery front retaining wall (Y = 30.05..31.65)
            difference() {
                translate([RIGHT_X0 - 0.1, WALL + BAT_DIV_Y, FLOOR - 0.1])
                    cube([RIGHT_BAY_W + 0.2, 1.6, 10.6]);
                // Battery lead wire slot above TP4056 PCB height
                translate([RIGHT_X0 + 2.0, WALL + BAT_DIV_Y - 0.5, FLOOR + 4.8])
                    cube([8.0, 2.6, 6.2]);
            }

            // ESP32-S3 stepped PCB support ledges (at Z = FLOOR + ESP_LEDGE_Z)
            // Left ledge (under left PCB edge, clears pins) + Right ledge + Rear stop
            translate([ESP_X0 - 0.1, WALL + 6.0, FLOOR - 0.1])
                cube([1.7, 52.0, ESP_LEDGE_Z + 0.1]);
            translate([DIV_X0 - 1.6, WALL + 6.0, FLOOR - 0.1])
                cube([1.7, 52.0, ESP_LEDGE_Z + 0.1]);
            // Front PCB stop posts (between/outside USB ports)
            translate([ESP_X0 - 0.1, WALL - 0.1, FLOOR - 0.1])
                cube([3.3, 4.1, ESP_LEDGE_Z + 0.1]);
            translate([DIV_X0 - 3.2, WALL - 0.1, FLOOR - 0.1])
                cube([3.3, 4.1, ESP_LEDGE_Z + 0.1]);
            // Rear PCB retention stop (keeps 63.4 mm board + antenna snug)
            translate([ESP_X0 + 6.0, WALL + ESP_BAY_L, FLOOR - 0.1])
                cube([16.0, 2.0, ESP_LEDGE_Z + 2.6]);

            // TP4056 3-axis snug cradle (PCB: X=36.9..65.2, Y=TP_Y0..TP_Y0+17.4)
            // Bottom support ledges (center open for solder joints)
            translate([TP_X_RIGHT - 29.6, TP_Y0, FLOOR - 0.1])
                cube([28.0, 2.2, TP_STANDOFF + 0.1]);
            translate([TP_X_RIGHT - 29.6, TP_Y0 + 15.2, FLOOR - 0.1])
                cube([28.0, 2.4, TP_STANDOFF + 0.1]);
            // Front lateral retaining lip (-Y; rear +Y is retained cleanly by the unified battery wall!)
            translate([TP_X_RIGHT - 29.6, TP_Y0 - 1.65, FLOOR - 0.1])
                cube([27.5, 1.5, TP_STANDOFF + 1.9]);
            // Rear USB-C thrust backstop (absorbs plug insertion force, clears corner solder pads)
            translate([TP_X_RIGHT - 31.6, TP_Y0 + 4.5, FLOOR - 0.1])
                cube([1.95, 8.4, TP_STANDOFF + 2.3]);

            // 4x Corner M2.5 screw bosses
            corner_positions()
                translate([0, 0, FLOOR - 0.1])
                    cylinder(d = BOSS_OD, h = INNER_H - 0.1);
        }

        // --- Cutouts ---

        // 1. ESP32-S3 Wide Dual USB-C Window with 45° outer flare (Front wall, Y = 0)
        pill_cutout_y(ESP_DUAL_CX, ESP_USB_Z, ESP_DUAL_W, USBC_H, WALL + 1.0);

        // 2. SPDT Power Slide Switch actuator slot + 2x M2 ear screw holes (Front wall, right side)
        translate([SW_X_CENTER - SW_SLOT_W/2, -0.5, SW_Z_CENTER - SW_SLOT_H/2])
            cube([SW_SLOT_W, WALL + 1.5, SW_SLOT_H]);
        for (dx = [-SW_HOLE_DX, SW_HOLE_DX]) {
            translate([SW_X_CENTER + dx, -0.5, SW_Z_CENTER])
                rotate([-90, 0, 0])
                    cylinder(d = SW_HOLE_D, h = WALL + 1.5);
            // Outer M2 Allen SHCS flat counterbore on front face (head Ø 3.8 mm -> 4.2 mm)
            translate([SW_X_CENTER + dx, -0.05, SW_Z_CENTER])
                rotate([-90, 0, 0])
                    cylinder(d = 4.2, h = 0.85);
        }

        // 3. TP4056 USB-C Charging Port (Right wall, X = OUTER_W)
        pill_cutout_x(TP_Y_CENTER, TP_USB_Z, USBC_W, USBC_H, WALL + 1.5);

        // 4. Corner M2.5 self-tapping pilot holes
        corner_positions()
            translate([0, 0, FLOOR + 2.5])
                cylinder(d = BOSS_PILOT, h = INNER_H + 1.0);

        // 5. Unobstructed wire pass-through cutting BOTH divider wall AND ESP32 right ledge
        translate([DIV_X0 - 2.6, WALL + 12.0, FLOOR + 0.2])
            cube([DIVIDER_W + 3.6, 12.0, 8.0]);

        // 6. Subtle Wi-Fi antenna relief (thins rear wall behind WROOM antenna to 1.0 mm)
        translate([ESP_X0 + 4.0, OUTER_L - WALL - 0.1, FLOOR + 6.0])
            cube([20.0, WALL - 0.9, 7.5]);
    }
}

// ============================================================================
// Top Lid (Flush fit + internal alignment lip + LED windows + Kaze-Katana engraving)
// ============================================================================

module enclosure_lid() {
    difference() {
        union() {
            // Outer top plate
            rounded_box(OUTER_W, OUTER_L, LID_T, CORNER_R);

            // Internal alignment lip (sits inside base cavity, clears corner bosses)
            difference() {
                translate([WALL + LIP_CLEAR, WALL + LIP_CLEAR, -LIP_H])
                    rounded_box(
                        INNER_W - 2 * LIP_CLEAR,
                        INNER_L - 2 * LIP_CLEAR,
                        LIP_H + 0.01,
                        max(0.8, CORNER_R - WALL)
                    );
                translate([WALL + LIP_CLEAR + 1.4, WALL + LIP_CLEAR + 1.4, -LIP_H - 0.5])
                    rounded_box(
                        INNER_W - 2 * (LIP_CLEAR + 1.4),
                        INNER_L - 2 * (LIP_CLEAR + 1.4),
                        LIP_H + 1.0,
                        max(0.5, CORNER_R - WALL - 1.2)
                    );
                // Cut lip away around the 4 corner screw bosses
                corner_positions()
                    translate([0, 0, -LIP_H - 0.5])
                        cylinder(d = BOSS_OD + 1.0, h = LIP_H + 1.0);
                // Notch lip above ESP32 dual USB-C window for thick cable plug clearance
                translate([ESP_DUAL_CX - ESP_DUAL_W/2 - 0.5, WALL - 0.5, -LIP_H - 0.5])
                    cube([ESP_DUAL_W + 1.0, 3.0, LIP_H + 1.0]);
            }

            // Gentle battery hold-down foam/rib pad on underside of lid (prevents rattle)
            translate([RIGHT_X0 + 14.0, WALL + BAT_DIV_Y + 15.0, -1.8])
                cube([26.0, 30.0, 1.8]);

            // TP4056 top clamp pillars (pad-free: #1 over metal USB-C shell, #2 on bare rear PCB edge)
            translate([TP_X_RIGHT - 4.9, TP_Y_CENTER - 2.0, -(BASE_H - (FLOOR + TP_STANDOFF + 3.82))])
                cube([3.0, 4.0, BASE_H - (FLOOR + TP_STANDOFF + 3.82) + 0.1]);
            translate([TP_X_RIGHT - 19.9, TP_Y0 + 15.6, -(BASE_H - (FLOOR + TP_STANDOFF + 1.15))])
                cube([3.0, 1.6, BASE_H - (FLOOR + TP_STANDOFF + 1.15) + 0.1]);

            // Underside plunger pads for print-in-place BOOT & RST flexure buttons (Ø 4.0 mm for forgiving alignment)
            translate([BTN1_X, BTN1_Y, -BTN_PLUNGER_H])
                cylinder(d = 4.0, h = BTN_PLUNGER_H + 0.1);
            translate([BTN2_X, BTN2_Y, -BTN_PLUNGER_H])
                cylinder(d = 4.0, h = BTN_PLUNGER_H + 0.1);
        }

        // 4x M2.5 Allen SHCS clearance + flat counterbore holes
        corner_positions() {
            translate([0, 0, -LIP_H - 1])
                cylinder(d = BOSS_CLR, h = LID_T + LIP_H + 2);
            translate([0, 0, LID_T - BOSS_CB_D])
                cylinder(d = BOSS_CBORE, h = BOSS_CB_D + 0.2);
        }

        // Upper half + 45° outer chamfer of ESP32 dual USB-C window (prevents lid from blocking thick cables)
        pill_cutout_y(ESP_DUAL_CX, ESP_USB_Z - BASE_H, ESP_DUAL_W, USBC_H, WALL + 1.2);

        // Soft compliant U-shaped cantilever flexure buttons (12.5 mm arm, 1.0 mm thinned hinge, 0.8 mm kerf)
        for (by = [BTN1_Y, BTN2_Y]) {
            // Top & bottom horizontal slots (12.5 mm long -> ~35x softer than old 7.5 mm x 2.0 mm beam)
            translate([BTN1_X - 10.5, by - 2.4, -0.5])
                cube([13.2, 0.8, LID_T + 1.0]);
            translate([BTN1_X - 10.5, by + 1.6, -0.5])
                cube([13.2, 0.8, LID_T + 1.0]);
            // Right vertical slot connecting them
            translate([BTN1_X + 1.9, by - 2.4, -0.5])
                cube([0.8, 4.8, LID_T + 1.0]);
            // Underside living-hinge thickness relief (thins flexing root from 2.0 mm down to 1.0 mm)
            translate([BTN1_X - 11.2, by - 1.7, -0.1])
                cube([9.0, 3.4, 1.1]);
        }

        // TP4056 LED1 & LED2 sight holes (Ø 2.2 mm + 45° top chamfer)
        for (lx = [TP_LED1_X, TP_LED2_X]) {
            translate([lx, TP_LED_Y, -1])
                cylinder(d = 2.2, h = LID_T + 2);
            translate([lx, TP_LED_Y, LID_T - 0.6])
                cylinder(d1 = 2.2, d2 = 3.4, h = 0.7);
        }

        // Exact ESP32-S3 4-leg WS2812B RGB LED cutout (Ø 3.8 mm + 45° top chamfer)
        translate([RGB_LED_X, RGB_LED_Y, -1])
            cylinder(d = 3.8, h = LID_T + 2);
        translate([RGB_LED_X, RGB_LED_Y, LID_T - 0.8])
            cylinder(d1 = 3.8, d2 = 5.4, h = 0.9);

        // Button legends next to flexure tabs (shifted left of 12.5 mm arm)
        translate([BTN1_X - 13.6, BTN1_Y, LID_T - 0.35])
            linear_extrude(height = 0.5)
                text("BOOT", size = 1.9, halign = "center", valign = "center", font = "Liberation Sans:style=Bold");
        translate([BTN2_X - 13.6, BTN2_Y, LID_T - 0.35])
            linear_extrude(height = 0.5)
                text("RST", size = 1.9, halign = "center", valign = "center", font = "Liberation Sans:style=Bold");

        // Subtle engraved top wordmark (0.4 mm deep — crisp, support-free)
        translate([OUTER_W / 2, OUTER_L * 0.68, LID_T - 0.4])
            linear_extrude(height = 0.6)
                text("KAZE-KATANA", size = 5.4, halign = "center", valign = "center",
                     font = "Liberation Sans:style=Bold");

        // Small port legends engraved near front edge (0.35 mm deep)
        translate([ESP_USB1_X, 6.2, LID_T - 0.35])
            linear_extrude(height = 0.5)
                text("OTG", size = 2.4, halign = "center", valign = "center", font = "Liberation Sans:style=Bold");
        translate([ESP_USB2_X, 6.2, LID_T - 0.35])
            linear_extrude(height = 0.5)
                text("UART", size = 2.4, halign = "center", valign = "center", font = "Liberation Sans:style=Bold");
        translate([SW_X_CENTER, 6.2, LID_T - 0.35])
            linear_extrude(height = 0.5)
                text("PWR", size = 2.4, halign = "center", valign = "center", font = "Liberation Sans:style=Bold");
    }
}

// ============================================================================
// Ghost Internal Components (for visual fit verification in assembly mode)
// ============================================================================

module ghost_components() {
    // 5000mAh LiPo Battery (10 x 52 x 58 mm)
    color([0.75, 0.78, 0.82, 0.85])
        translate([RIGHT_X0 + 1.0, WALL + BAT_DIV_Y + 2.0, FLOOR + 0.2])
            cube([52.0, 58.0, 10.0]);

    // ESP32-S3-DevKitC approximate envelope
    color([0.12, 0.22, 0.35, 0.85])
        translate([ESP_PCB_X0, WALL + 0.5, FLOOR + ESP_LEDGE_Z])
            cube([27.94, 57.15, 1.0]);
    color([0.75, 0.77, 0.80, 0.9])
        translate([ESP_PCB_X0 + 5.0, WALL + 44.0, FLOOR + ESP_LEDGE_Z + 1.0])
            cube([18.0, 18.0, 2.3]);

    // TP4056 Charger board
    color([0.1, 0.38, 0.55, 0.85])
        translate([TP_X_RIGHT - 29.5, TP_Y0, FLOOR + TP_STANDOFF])
            cube([28.3, 17.4, 3.6]);
}

// ============================================================================
// Part Selection
// ============================================================================

if (PART == "base") {
    enclosure_base();
} else if (PART == "lid") {
    // Print lid upside-down so outer top face sits flat on build plate!
    translate([OUTER_W, 0, LID_T])
        rotate([0, 180, 0])
            enclosure_lid();
} else if (PART == "exploded") {
    color("#20232a") enclosure_base();
    ghost_components();
    color("#2c313a") translate([0, 0, BASE_H + 14]) enclosure_lid();
} else {
    color("#20232a") enclosure_base();
    color("#2c313a") translate([0, 0, BASE_H]) enclosure_lid();
}
