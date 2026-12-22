/*
 * Optimum Dungeon: a small map of the floor, in the corner of the screen.
 * Shown by itself on wide screens; the M key turns it on or off on any screen.
 * Part of Optimum Dungeon, GPL-3.
 */
package com.watabou.pixeldungeon.ui;

import android.graphics.Bitmap;

import com.watabou.gltextures.SmartTexture;
import com.watabou.noosa.Game;
import com.watabou.noosa.Image;
import com.watabou.pixeldungeon.Dungeon;
import com.watabou.pixeldungeon.actors.mobs.Mob;
import com.watabou.pixeldungeon.actors.mobs.npcs.NPC;
import com.watabou.pixeldungeon.levels.Level;
import com.watabou.pixeldungeon.levels.Terrain;
import com.watabou.pixeldungeon.scenes.PixelScene;

public class Minimap extends Image {
	
	private static final int SIZE	= Level.WIDTH;
	private static final int SCALE	= 2;
	
	private static final int NONE		= 0x90070516;
	private static final int WALL		= 0xD0504494;
	private static final int FLOOR		= 0xD0201a44;
	private static final int WATER		= 0xD0234a80;
	private static final int DOOR		= 0xFFB0702c;
	private static final int EXIT		= 0xFF3a9bff;
	private static final int ENTRANCE	= 0xFFff4fb0;
	private static final int HERO		= 0xFFFFFFFF;
	private static final int ENEMY		= 0xFFff3b3b;
	private static final int FRIEND		= 0xFF53fc88;
	private static final int ITEM		= 0xFFffd34a;
	
	// 0: not chosen (wide screens show it), 1: on, 2: off
	private static int choice = 0;
	
	private int[] pixels = new int[SIZE * SIZE];
	private float left = 0;
	
	public Minimap() {
		super();
		texture( new SmartTexture( Bitmap.createBitmap( SIZE, SIZE, Bitmap.Config.ARGB_8888 ) ) );
		scale.set( SCALE );
	}
	
	public static boolean shown() {
		return choice == 0 ? PixelScene.wide() : choice == 1;
	}
	
	public static boolean toggle() {
		choice = shown() ? 2 : 1;
		return choice == 1;
	}
	
	@Override
	public void update() {
		super.update();
		if (visible && (left -= Game.elapsed) <= 0) {
			left = 0.25f;
			refresh();
		}
	}
	
	private void refresh() {
		
		Level level = Dungeon.level;
		if (level == null || Dungeon.hero == null) {
			return;
		}
		
		for (int i=0; i < Level.LENGTH; i++) {
			int c = NONE;
			if (level.visited[i] || level.mapped[i]) {
				int t = level.map[i];
				if (i == level.exit) {
					c = EXIT;
				} else if (i == level.entrance) {
					c = ENTRANCE;
				} else if (t == Terrain.DOOR || t == Terrain.OPEN_DOOR || t == Terrain.LOCKED_DOOR) {
					c = DOOR;
				} else if (Level.water[i]) {
					c = WATER;
				} else if (Level.solid[i]) {
					c = nearOpen( level, i ) ? WALL : NONE;
				} else {
					c = FLOOR;
				}
				if (level.heaps.get( i ) != null && level.visited[i]) {
					c = ITEM;
				}
			}
			pixels[i] = c;
		}
		
		for (Mob mob : level.mobs) {
			if (Dungeon.visible[mob.pos]) {
				pixels[mob.pos] = mob instanceof NPC ? FRIEND : ENEMY;
			}
		}
		pixels[Dungeon.hero.pos] = HERO;
		
		// the graphics card wants red and blue the other way round
		for (int i=0; i < pixels.length; i++) {
			int c = pixels[i];
			pixels[i] = (c & 0xFF00FF00) | ((c & 0xFF) << 16) | ((c >> 16) & 0xFF);
		}
		texture.pixels( SIZE, SIZE, pixels );
	}
	
	// only the walls around rooms, not solid rock
	private boolean nearOpen( Level level, int cell ) {
		for (int d : Level.NEIGHBOURS8) {
			int n = cell + d;
			if (n >= 0 && n < Level.LENGTH && !Level.solid[n] && (level.visited[n] || level.mapped[n])) {
				return true;
			}
		}
		return false;
	}
}
