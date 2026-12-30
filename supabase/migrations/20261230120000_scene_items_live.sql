CREATE TRIGGER trg_sceneitem_instance_notify
  AFTER INSERT OR DELETE OR UPDATE ON data.data_tbl_sceneitem_instance
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.notify_table_change();
