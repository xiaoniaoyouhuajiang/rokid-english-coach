<script type="application/json" def>
{
  "navigationBarTitleText": "English Coach",
  "navigationStyle": "custom"
}
</script>

<script setup>
import coachPage from '../../lib/page.js';

export default { ...coachPage };
</script>

<page>
  <view class="shell">
    <view class="header">
      <text class="kicker">{{ kicker }}</text>
      <text class="title">{{ title }}</text>
    </view>
    <view class="main">
      <text class="{{ compact ? 'message compact' : 'message' }}" ink:for="{{ displayLines }}" ink:key="id">{{ item.text }}</text>
      <input ink:if="{{ typing }}" class="entry" value="{{ draft }}" placeholder="{{ placeholder }}" maxLength="420" bindinput="setDraft" />
    </view>
    <view class="controls">
      <view class="row" ink:for="{{ rows }}" ink:for-item="row" ink:key="id">
        <view class="{{ item.active ? 'action active' : 'action' }}" ink:for="{{ row.items }}" ink:key="id" data-action="{{ item.id }}" bindtap="onAction">
          <text>{{ item.label }}</text>
        </view>
      </view>
    </view>
    <text class="status">{{ status }}</text>
  </view>
</page>

<style>
.shell {
  box-sizing: border-box;
  width: 100%;
  height: 100vh;
  padding: 14px 26px 8px;
  display: flex;
  flex-direction: column;
  color: #40ff5e;
}
.header {
  display: flex;
  flex-direction: column;
  border-bottom: 1px solid #40ff5e61;
  padding-bottom: 8px;
}
.kicker {
  color: #40ff5eba;
  font-size: 15px;
  line-height: 19px;
}
.title {
  color: #40ff5e;
  font-size: 29px;
  font-weight: 700;
  line-height: 34px;
}
.main {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  padding: 5px 0;
}
.message {
  color: #40ff5ee8;
  font-size: 21px;
  line-height: 26px;
}
.message.compact {
  font-size: 19px;
  line-height: 22px;
}
.entry {
  box-sizing: border-box;
  width: 100%;
  height: 34px;
  color: #40ff5e;
  border: 1px solid #40ff5ea8;
  border-radius: 4px;
  margin-top: 10px;
  padding: 1px 6px;
  font-size: 18px;
}
.controls {
  display: flex;
  flex-direction: column;
}
.row {
  display: flex;
  flex-direction: row;
  margin-bottom: 5px;
}
.action {
  box-sizing: border-box;
  width: 49%;
  min-height: 35px;
  margin-right: 2%;
  padding: 4px 9px;
  border: 1px solid #40ff5e63;
  border-radius: 4px;
  color: #40ff5ed9;
  font-size: 17px;
  line-height: 24px;
}
.action:last-child {
  margin-right: 0;
}
.action.active, .action:focus {
  padding: 3px 8px;
  border: 2px solid #40ff5e;
  background-color: #40ff5e22;
  color: #40ff5e;
}
.status {
  min-height: 32px;
  color: #40ff5eba;
  font-size: 14px;
  line-height: 16px;
}
</style>
