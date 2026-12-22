/*
 * Optimum Dungeon: a bandage that gives back a quarter of your health.
 * Part of Optimum Dungeon, GPL-3.
 */
package com.optimum.dungeon;

import com.watabou.pixeldungeon.Assets;
import com.watabou.pixeldungeon.actors.buffs.Bleeding;
import com.watabou.pixeldungeon.actors.buffs.Buff;
import com.watabou.pixeldungeon.actors.hero.Hero;
import com.watabou.noosa.audio.Sample;
import com.watabou.utils.Random;
import com.watabou.pixeldungeon.effects.Speck;
import com.watabou.pixeldungeon.items.Item;
import java.util.ArrayList;
import com.watabou.pixeldungeon.sprites.CharSprite;
import com.watabou.pixeldungeon.utils.GLog;

public class Bandage extends Item {
	
	{
		name = "bandage";
		image = 134;
		defaultAction = AC_USE;
		stackable = true;
	}
	
	public static final String AC_USE = "USE";
	
	private static final float TIME = 3f;
	
	@Override
	public ArrayList<String> actions( Hero hero ) {
		ArrayList<String> actions = super.actions( hero );
		actions.add( AC_USE );
		return actions;
	}
	
	@Override
	public void execute( Hero hero, String action ) {
		if (action.equals( AC_USE )) {
			
			if (hero.HP >= hero.HT) {
				GLog.w( "You don't need a bandage right now" );
				return;
			}
			
			detach( hero.belongings.backpack );
			
			int heal = Math.min( hero.HT - hero.HP, hero.HT / 4 + 1 );
			hero.HP += heal;
			Buff.detach( hero, Bleeding.class );
			
			hero.sprite.emitter().burst( Speck.factory( Speck.HEALING ), 3 );
			hero.sprite.showStatus( CharSprite.POSITIVE, "+" + heal );
			hero.sprite.operate( hero.pos );
			Sample.INSTANCE.play( Assets.SND_ITEM );
			
			hero.busy();
			hero.spend( TIME );
			
		} else {
			super.execute( hero, action );
		}
	}
	
	@Override
	public boolean isUpgradable() {
		return false;
	}
	
	@Override
	public boolean isIdentified() {
		return true;
	}
	
	@Override
	public Item random() {
		quantity = Random.IntRange( 1, 2 );
		return this;
	}
	
	@Override
	public int price() {
		return 12 * quantity;
	}
	
	@Override
	public String info() {
		return
			"Clean cloth, tightly rolled. Putting it on takes a few turns, stops bleeding and gives back a quarter of your health.";
	}
}
